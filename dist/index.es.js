import T from "node:crypto";
import g, { Schema as z, model as H } from "mongoose";
import { availableParallelism as I } from "node:os";
import P from "express-session";
import N from "connect-mongo";
import U from "express-rate-limit";
import M from "bcryptjs";
const A = (function() {
  let o, a;
  function f(l) {
    const s = Buffer.from(l, "hex");
    if (!/^[0-9a-fA-F]{64}$/.test(l) || s.length !== 32)
      throw new Error(
        "Encryption key must be a 64-character hexadecimal string (32 bytes)."
      );
    return s;
  }
  function y(l) {
    o = l;
  }
  function p(l) {
    a = f(l);
  }
  function w() {
    return a?.length === 32;
  }
  function b(l) {
    if (l == null) return l;
    const s = typeof l == "string" ? l : String(l);
    if (!w() || !a)
      throw new Error("Encryption key must be configured before encrypting data.");
    const c = T.randomBytes(12), n = T.createCipheriv(o, a, c);
    let u = n.update(s, "utf8", "hex");
    u += n.final("hex");
    const S = n.getAuthTag().toString("hex");
    return `${c.toString("hex")}:${S}:${u}`;
  }
  function $(l) {
    if (!w() || !a)
      throw new Error("Encryption key must be configured before decrypting data.");
    const [s, c, n] = l.split(":");
    if (!s || !c || !n)
      throw new Error("Invalid encrypted text format.");
    const u = Buffer.from(s, "hex"), S = Buffer.from(c, "hex"), O = T.createDecipheriv(o, a, u);
    O.setAuthTag(S);
    let m = O.update(n, "hex", "utf8");
    return m += O.final("utf8"), m;
  }
  function v(l) {
    if (typeof l != "string") return !1;
    const s = l.split(":");
    return s.length === 3 && s[0].length === 24 && s[1].length === 32;
  }
  return y("aes-256-gcm"), {
    encrypt: b,
    decrypt: $,
    isConfigured: w,
    isEncrypted: v,
    setEncryptionAlgorithm: y,
    setEncryptionKey: p
  };
})(), Z = async () => {
  await g.disconnect(), console.log("MongoDB disconnected successfully.");
}, X = async (o, a = {}) => {
  if (!o) throw new Error("Mongo db url is not defined");
  g.set("strictQuery", !0), await g.connect(o, {
    maxPoolSize: 10,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 1e4,
    socketTimeoutMS: 45e3,
    heartbeatFrequencyMS: 2e3,
    retryWrites: !0,
    ...a
  }), console.log("MongoDB connected successfully");
}, K = I();
function F(o = !1, a = 1) {
  if (!o) return 1;
  const f = Number.isInteger(a) && a > 0 ? a : 1;
  return Math.min(f, Math.max(K, 1));
}
const q = { ObjectId: g.Schema.Types.ObjectId, Decimal128: g.Schema.Types.Decimal128 }, ee = g.isValidObjectId, te = async (o, a) => g.connection.transaction(o, a), ne = () => g.connection.readyState, V = async (o, a = {}, f = !1) => {
  if (!g.connection.db) throw new Error("MongoDB is not connected.");
  return f ? g.connection.db.admin().command(o, a) : g.connection.db.command(o, a);
}, re = (o) => {
  if (!g.connection.db) throw new Error("MongoDB is not connected.");
  return g.connection.db.collection(o);
}, oe = g.mongo.MongoClient, se = g.Types.ObjectId, ae = () => {
  if (!g.connection.db) throw new Error("MongoDB is not connected.");
  return g.connection.db;
}, ie = (o, a = {}) => V(o, a, !0), ce = (o) => function(a, f, y) {
  const p = a.headers.origin;
  if (p && o.includes(p) && (f.setHeader("Access-Control-Allow-Origin", p), f.setHeader("Access-Control-Allow-Credentials", "true")), f.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS"
  ), f.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  ), a.method === "OPTIONS") {
    f.sendStatus(204);
    return;
  }
  y();
};
function ue(o, a, f, y, p = {}) {
  const w = g.connection.getClient(), b = y ? { mongoUrl: y } : w ? { client: w } : (() => {
    throw new Error(
      "MongoDB session store requires a connected Mongoose client or a mongoUrl."
    );
  })(), $ = N.create({
    ...b,
    dbName: f,
    touchAfter: 24 * 3600,
    crypto: { secret: o }
  }), { cookie: v, ...l } = p;
  return P({
    secret: o,
    resave: !1,
    saveUninitialized: !1,
    rolling: !0,
    ...l,
    store: $,
    cookie: {
      secure: a === "production",
      httpOnly: !0,
      sameSite: "lax",
      maxAge: 1e3 * 60 * 60 * 24,
      ...v
    }
  });
}
const fe = (o = {}) => U({
  windowMs: 900 * 1e3,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: !1,
  ...o
});
function le(o, a, f) {
  return o.session.userId ? f() : a.status(401).json({
    authenticated: !1,
    error: "No autorizado"
  });
}
const L = (o, a, f = [], y = [], p = {}) => {
  if (f.length > 0 && !A.isConfigured())
    throw new Error(
      "OwlCrypto.setEncryptionKey must be called before creating a model with encrypted fields."
    );
  const w = new z(a, {
    timestamps: p.timestamps ?? !0
  });
  function b(e) {
    e && f.forEach((t) => {
      if (e[t] && A.isEncrypted(e[t]))
        try {
          e[t] = A.decrypt(e[t]);
        } catch (i) {
          const r = i instanceof Error ? i.message : String(i);
          console.error(`Error decrypting field ${t}:`, r);
        }
    });
  }
  function $(e) {
    return typeof e != "string" ? !1 : /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(e);
  }
  function v(e) {
    const t = e.split(".");
    if (t.length === 1) return e;
    let i = null;
    for (let r = t.length - 1; r >= 0; r--)
      r === t.length - 1 ? i = { path: t[r] } : i = { path: t[r], populate: i };
    return i || e;
  }
  function l(e, t, i) {
    e.pre("save", async function() {
      t.forEach((r) => {
        this.isModified(r) && this[r] && !A.isEncrypted(this[r]) && (this[r] = A.encrypt(this[r]));
      });
      for (const r of i)
        if (this.isModified(r) && this[r] && !$(this[r])) {
          const d = await M.genSalt(p.bcryptSaltRounds ?? 10);
          this[r] = await M.hash(this[r], d);
        }
    }), e.pre(
      ["findOneAndUpdate", "updateOne", "updateMany"],
      async function() {
        const r = this.getUpdate();
        if (r) {
          t.forEach((d) => {
            const h = r[d] || r.$set && r.$set[d];
            if (h && typeof h == "string" && !A.isEncrypted(h)) {
              const C = A.encrypt(h);
              r[d] && (r[d] = C), r.$set && r.$set[d] && (r.$set[d] = C);
            }
          });
          for (const d of i) {
            const h = r[d] || r.$set && r.$set[d];
            if (h && typeof h == "string" && !$(h)) {
              const C = await M.genSalt(p.bcryptSaltRounds ?? 10), D = await M.hash(h, C);
              r[d] && (r[d] = D), r.$set && r.$set[d] && (r.$set[d] = D);
            }
          }
        }
      }
    ), e.post(["find", "findOne", "findOneAndUpdate"], function(r) {
      r && (Array.isArray(r) ? r.forEach(b) : b(r));
    }), e.set("toJSON", {
      transform: (r, d) => (t.forEach((h) => delete d[h]), i.forEach((h) => delete d[h]), d)
    });
  }
  function s(e, t) {
    return t && (Array.isArray(t) ? t.forEach((i) => {
      typeof i == "string" && i.includes(".") ? e = e.populate(v(i)) : e = e.populate(i);
    }) : typeof t == "string" && t.includes(".") ? e = e.populate(v(t)) : e = e.populate(t)), e;
  }
  function c(e, t) {
    if (t.page && t.pageSize) {
      const i = (t.page - 1) * t.pageSize;
      e = e.skip(i).limit(t.pageSize);
    } else t.skip !== void 0 && t.limit ? e = e.skip(t.skip).limit(t.limit) : t.limit && (e = e.limit(t.limit));
    return e;
  }
  (f.length > 0 || y.length > 0) && l(w, f, y);
  for (const e of p.indexes ?? []) w.index(e.fields, e.options);
  const n = g.models[o] ?? H(o, w);
  function u(e, t) {
    return t.populate && (e = s(e, t.populate)), t.select && (e = e.select(t.select)), t.sort && (e = e.sort(t.sort)), t.session && (e = e.session(t.session)), t.lean && (e = e.lean()), c(e, t);
  }
  const S = async (e, t, i) => {
    if (!y.includes(t))
      throw new Error(
        `The field '${t}' is not registered in the hashedFields of this model.`
      );
    const r = await n.findById(e).select(`+${t}`).lean();
    return !r || !r[t] ? !1 : await M.compare(i, r[t]);
  }, O = async (e = {}) => {
    let t = n.find();
    return await u(t, e);
  }, m = async (e, t = {}) => {
    let i = n.findById(e);
    return await u(i, t);
  }, E = async (e = {}, t = {}) => {
    let i = n.findOne(e);
    return await u(i, t);
  }, j = async (e = {}, t = {}) => {
    let i = n.find(e);
    return await u(i, t);
  }, k = async (e) => await n.findByIdAndDelete(e), B = async (e, t = {}) => await new n(e).save(t), x = async (e, t, i = {}) => {
    let r = n.findByIdAndUpdate(e, t, {
      new: !0,
      ...i
    });
    return await u(r, i);
  };
  return {
    modelName: o,
    fieldNames: Object.freeze(Object.keys(n.schema.paths)),
    initialize: async () => {
      await n.init();
    },
    saveMany: async (e, t = {}) => await n.create(e, t),
    updateWhere: async (e, t, i = {}) => await u(n.findOneAndUpdate(e, t, { new: !0, ...i }), i),
    updateMany: async (e, t, i = {}) => await n.updateMany(e, t, i),
    deleteMany: async (e, t = {}) => await n.deleteMany(e, t),
    countDocuments: async (e = {}, t = {}) => await n.countDocuments(e).session(t.session ?? null),
    exists: async (e, t = {}) => !!await n.exists(e).session(t.session ?? null),
    aggregate: async (e, t = {}) => await n.aggregate(e).option(t),
    watch: (e = [], t = {}) => n.watch(e, t),
    delete: k,
    compareHash: S,
    getAll: O,
    getById: m,
    getByCoincidence: j,
    getOne: E,
    save: B,
    update: x
  };
}, de = (o) => L("State", {
  name: {
    type: String,
    required: !0
  },
  description: {
    type: String,
    default: ""
  },
  entity: {
    type: String,
    enum: o,
    required: !0
  }
}), ge = ({ entityId: o, model: a, populatedFields: f = [] }) => {
  async function y(s, c) {
    try {
      const { id: n } = s.params;
      if (!await a.delete(n)) {
        c.status(404).json({ message: `${o} not found.` });
        return;
      }
      c.json({ message: `${o} removed.` });
    } catch (n) {
      c.status(500).json({
        message: `${o} remove error.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  async function p(s, c) {
    try {
      const n = s.query.page ? parseInt(s.query.page) : void 0, u = s.query.pageSize ? parseInt(s.query.pageSize) : void 0, S = s.query.limit ? parseInt(s.query.limit) : void 0, O = s.query.skip ? parseInt(s.query.skip) : void 0, m = {
        populate: f
      };
      n !== void 0 && (m.page = n), u !== void 0 && (m.pageSize = u), S !== void 0 && (m.limit = S), O !== void 0 && (m.skip = O);
      const E = await a.getAll(m);
      c.json(E);
    } catch (n) {
      c.status(500).json({
        message: `${o} list error.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  async function w(s, c) {
    try {
      const { id: n } = s.params, u = await a.getById(n, {
        populate: f
      });
      if (!u) {
        c.status(404).json({ message: `${o} not found.` });
        return;
      }
      c.json(u);
    } catch (n) {
      c.status(500).json({
        message: `${o} search error.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  async function b(s, c) {
    try {
      const n = s.query.filter ? JSON.parse(s.query.filter) : s.body, u = await a.getOne(n, {
        populate: f
      });
      if (!u) {
        c.status(404).json({ message: `${o} not found.` });
        return;
      }
      c.json(u);
    } catch (n) {
      c.status(500).json({
        message: `${o} search error.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  async function $(s, c) {
    try {
      const { query: n, page: u, pageSize: S, limit: O, skip: m } = s.body;
      if (!n) {
        c.status(400).json({
          message: "Search query is required in request body."
        });
        return;
      }
      const E = {
        populate: f
      };
      u !== void 0 && (E.page = u), S !== void 0 && (E.pageSize = S), O !== void 0 && (E.limit = O), m !== void 0 && (E.skip = m);
      const j = await a.getByCoincidence(n, E);
      c.json(j);
    } catch (n) {
      c.status(500).json({
        message: `${o} search error.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  async function v(s, c) {
    try {
      const n = await a.save(s.body);
      c.status(201).json(n);
    } catch (n) {
      c.status(400).json({
        message: `${o} register error.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  async function l(s, c) {
    try {
      const { id: n } = s.params, u = await a.update(n, s.body, {
        populate: f
      });
      if (!u) {
        c.status(404).json({ message: `${o} not found.` });
        return;
      }
      c.json(u);
    } catch (n) {
      c.status(500).json({
        message: `${o} error update.`,
        error: n instanceof Error ? n.message : String(n)
      });
    }
  }
  return {
    delete: y,
    getAll: p,
    getById: w,
    getByCoincidence: $,
    getOne: b,
    register: v,
    update: l
  };
};
export {
  ie as OwlAdminCommand,
  F as OwlClusterWorkerCount,
  re as OwlCollection,
  ge as OwlController,
  ce as OwlCors,
  A as OwlCrypto,
  ae as OwlDatabase,
  le as OwlIsAuth,
  ee as OwlIsValidId,
  L as OwlModel,
  oe as OwlMongoClient,
  Z as OwlMongoClose,
  V as OwlMongoCommand,
  X as OwlMongoConnect,
  ne as OwlMongoStatus,
  se as OwlObjectId,
  fe as OwlRateLimit,
  ue as OwlSession,
  de as OwlState,
  te as OwlTransaction,
  q as OwlTypes
};
