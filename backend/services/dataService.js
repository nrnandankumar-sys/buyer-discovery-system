const fs = require('fs');
const path = require('path');
const { getDbState } = require('../config/db');
const models = require('../models');
const { generateId } = require('../utils/normalize');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DEMO_STORE_PATH = path.join(DATA_DIR, 'demo-store.json');

const COLLECTIONS = [
  'User',
  'Company',
  'Buyer',
  'EmailValidation',
  'AiClassification',
  'ProductPdf',
  'Campaign',
  'EmailHistory',
  'Suppression',
  'DuplicateLog',
  'Setting',
];

let demoStore = null;

function ensureDemoStore() {
  if (demoStore) return demoStore;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DEMO_STORE_PATH)) {
    try {
      demoStore = JSON.parse(fs.readFileSync(DEMO_STORE_PATH, 'utf8'));
      for (const col of COLLECTIONS) {
        if (!Array.isArray(demoStore[col])) demoStore[col] = [];
      }
      return demoStore;
    } catch {
      // Recreate corrupted file cleanly
    }
  }
  demoStore = {};
  for (const col of COLLECTIONS) demoStore[col] = [];
  persistDemoStore();
  return demoStore;
}

function persistDemoStore() {
  if (!demoStore) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DEMO_STORE_PATH, JSON.stringify(demoStore, null, 2), 'utf8');
}

function normalizeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (obj._id !== undefined && obj._id !== null) {
    obj._id = String(obj._id);
  }
  return obj;
}

function matchesFilter(doc, filter = {}) {
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(val)) {
      if (!val.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (val && typeof val === 'object' && !(val instanceof RegExp) && !(val instanceof Date)) {
      if ('$in' in val) {
        if (!val.$in.map(String).includes(String(doc[key]))) return false;
      } else if ('$ne' in val) {
        if (String(doc[key]) === String(val.$ne)) return false;
      } else if ('$regex' in val) {
        const re = new RegExp(val.$regex, val.$options || '');
        if (!re.test(String(doc[key] || ''))) return false;
      }
      continue;
    }
    if (val instanceof RegExp) {
      if (!val.test(String(doc[key] || ''))) return false;
      continue;
    }
    if (String(doc[key]) !== String(val)) return false;
  }
  return true;
}

function sortDocs(docs, sortSpec) {
  if (!sortSpec) return docs;
  const entries = Object.entries(sortSpec);
  if (!entries.length) return docs;
  return [...docs].sort((a, b) => {
    for (const [key, dir] of entries) {
      const av = a[key] ?? '';
      const bv = b[key] ?? '';
      if (av === bv) continue;
      if (dir === -1 || dir === 'desc') return av < bv ? 1 : -1;
      return av > bv ? 1 : -1;
    }
    return 0;
  });
}

function isMongo() {
  return getDbState().mode === 'mongodb';
}

function createRepo(collectionName) {
  const Model = models[collectionName];

  return {
    async find(filter = {}, options = {}) {
      if (isMongo()) {
        let q = Model.find(filter);
        if (options.sort) q = q.sort(options.sort);
        if (options.skip) q = q.skip(options.skip);
        if (options.limit) q = q.limit(options.limit);
        const docs = await q.lean();
        return docs.map(normalizeDoc);
      }
      const store = ensureDemoStore();
      let list = store[collectionName].filter((d) => matchesFilter(d, filter));
      if (options.sort) list = sortDocs(list, options.sort);
      if (options.skip) list = list.slice(options.skip);
      if (options.limit) list = list.slice(0, options.limit);
      return list.map((d) => ({ ...d }));
    },

    async findOne(filter = {}) {
      if (isMongo()) {
        const doc = await Model.findOne(filter).lean();
        return normalizeDoc(doc);
      }
      const store = ensureDemoStore();
      const found = store[collectionName].find((d) => matchesFilter(d, filter));
      return found ? { ...found } : null;
    },

    async findById(id) {
      if (!id) return null;
      if (isMongo()) {
        try {
          const doc = await Model.findById(id).lean();
          return normalizeDoc(doc);
        } catch {
          return null;
        }
      }
      const store = ensureDemoStore();
      const found = store[collectionName].find((d) => String(d._id) === String(id));
      return found ? { ...found } : null;
    },

    async count(filter = {}) {
      if (isMongo()) {
        return Model.countDocuments(filter);
      }
      const store = ensureDemoStore();
      return store[collectionName].filter((d) => matchesFilter(d, filter)).length;
    },

    async create(data) {
      if (isMongo()) {
        const doc = await Model.create(data);
        return normalizeDoc(doc);
      }
      const store = ensureDemoStore();
      const now = new Date().toISOString();
      const doc = {
        _id: generateId(),
        ...data,
        createdAt: data.createdAt || now,
        updatedAt: data.updatedAt || now,
      };
      // Enforce unique normalizedEmail / email / key constraints like Mongoose indexes
      if (
        (collectionName === 'Buyer' || collectionName === 'Suppression') &&
        doc.normalizedEmail &&
        store[collectionName].some((x) => x.normalizedEmail === doc.normalizedEmail)
      ) {
        const err = new Error(`Duplicate normalizedEmail: ${doc.normalizedEmail}`);
        err.code = 11000;
        throw err;
      }
      if (
        collectionName === 'User' &&
        doc.email &&
        store[collectionName].some((x) => x.email === doc.email.toLowerCase())
      ) {
        const err = new Error(`Duplicate email: ${doc.email}`);
        err.code = 11000;
        throw err;
      }
      if (
        collectionName === 'Setting' &&
        doc.key &&
        store[collectionName].some((x) => x.key === doc.key)
      ) {
        const err = new Error(`Duplicate key: ${doc.key}`);
        err.code = 11000;
        throw err;
      }
      store[collectionName].push(doc);
      persistDemoStore();
      return { ...doc };
    },

    async updateById(id, patch) {
      if (isMongo()) {
        const doc = await Model.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).lean();
        return normalizeDoc(doc);
      }
      const store = ensureDemoStore();
      const idx = store[collectionName].findIndex((d) => String(d._id) === String(id));
      if (idx === -1) return null;
      const updated = {
        ...store[collectionName][idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      store[collectionName][idx] = updated;
      persistDemoStore();
      return { ...updated };
    },

    async upsertOne(filter, patch) {
      if (isMongo()) {
        const doc = await Model.findOneAndUpdate(
          filter,
          { $set: patch },
          { new: true, upsert: true, runValidators: true }
        ).lean();
        return normalizeDoc(doc);
      }
      const store = ensureDemoStore();
      const idx = store[collectionName].findIndex((d) => matchesFilter(d, filter));
      const now = new Date().toISOString();
      if (idx === -1) {
        const doc = { _id: generateId(), ...filter, ...patch, createdAt: now, updatedAt: now };
        store[collectionName].push(doc);
        persistDemoStore();
        return { ...doc };
      }
      const updated = { ...store[collectionName][idx], ...patch, updatedAt: now };
      store[collectionName][idx] = updated;
      persistDemoStore();
      return { ...updated };
    },

    async deleteById(id) {
      if (isMongo()) {
        const doc = await Model.findByIdAndDelete(id).lean();
        return normalizeDoc(doc);
      }
      const store = ensureDemoStore();
      const idx = store[collectionName].findIndex((d) => String(d._id) === String(id));
      if (idx === -1) return null;
      const [removed] = store[collectionName].splice(idx, 1);
      persistDemoStore();
      return removed;
    },

    async deleteMany(filter = {}) {
      if (isMongo()) {
        return Model.deleteMany(filter);
      }
      const store = ensureDemoStore();
      const before = store[collectionName].length;
      store[collectionName] = store[collectionName].filter((d) => !matchesFilter(d, filter));
      persistDemoStore();
      return { deletedCount: before - store[collectionName].length };
    },
  };
}

const repos = {
  users: createRepo('User'),
  companies: createRepo('Company'),
  buyers: createRepo('Buyer'),
  validations: createRepo('EmailValidation'),
  classifications: createRepo('AiClassification'),
  pdfs: createRepo('ProductPdf'),
  campaigns: createRepo('Campaign'),
  history: createRepo('EmailHistory'),
  suppressions: createRepo('Suppression'),
  duplicates: createRepo('DuplicateLog'),
  settings: createRepo('Setting'),
};

module.exports = { repos, isMongo };
