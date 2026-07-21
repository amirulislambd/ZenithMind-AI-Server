import { Document, MongoClient, Collection, Db, ObjectId } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const uri = process.env.MONGO_URI || process.env.MONGODB_URI || "";
if (!uri) {
  console.error(
    "⚠️ Missing MONGO_URI/MONGODB_URI environment variable. " +
    "Database operations will use fallback mode."
  );
}

let client: MongoClient | null = null;
if (uri) {
  try {
    client = new MongoClient(uri);
  } catch (error) {
    console.error("⚠️ Invalid MONGODB_URI provided. Database will use fallback mode.", error);
  }
}

function createFallbackCollection<
  T extends Document = Document,
>(): Collection<T> {
  return {
    async findOne() {
      return null;
    },
    async updateOne() {
      return {
        acknowledged: true,
        matchedCount: 0,
        modifiedCount: 0,
        upsertedCount: 0,
        upsertedId: null,
      };
    },
    async deleteOne() {
      return { acknowledged: true, deletedCount: 0 };
    },
    async insertOne() {
      return { acknowledged: true, insertedId: new ObjectId() };
    },
    async insertMany() {
      return { acknowledged: true, insertedCount: 0, insertedIds: [] };
    },
    async find() {
      return {
        toArray: async () => [],
        hasNext: async () => false,
        next: async () => null,
      };
    },
  } as unknown as Collection<T>;
}

async function connectWithRetry(retries = 3): Promise<Db> {
  if (!client) {
    throw new Error("No MongoDB client — MONGO_URI/MONGODB_URI not set.");
  }
  try {
    await client.connect();
    console.log("🍃 Native MongoDB Client connected successfully");
    return client.db("zenith-mind");
  } catch (error) {
    if (retries > 0) {
      console.warn(
        `MongoDB connection failed, retrying (${retries} attempts left)...`,
        error,
      );
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return connectWithRetry(retries - 1);
    }

    console.error(
      "⚠️ MongoDB unavailable. Continuing with fallback mode.",
      error,
    );
    throw error;
  }
}

const dbPromise: Promise<Db> = (async () => {
  try {
    return await connectWithRetry();
  } catch (error) {
    console.warn(
      "⚠️ MongoDB unavailable. Continuing with fallback mode.",
      error,
    );
    return {} as Db;
  }
})();

export type Collections = {
  user: Collection<Document>;
  session: Collection<Document>;
  items: Collection<Document>;
  chats: Collection<Document>;
};

export async function getCollections(): Promise<Collections> {
  try {
    const db = await dbPromise;
    return {
      user: db.collection("user"),
      session: db.collection("session"),
      items: db.collection("items"),
      chats: db.collection("chats"),
    };
  } catch (error) {
    console.warn(
      "Using in-memory fallback collections because MongoDB is unavailable.",
      error,
    );
    return {
      user: createFallbackCollection(),
      session: createFallbackCollection(),
      items: createFallbackCollection(),
      chats: createFallbackCollection(),
    };
  }
}

export async function getCollection<T extends Document = Document>(
  name: string,
): Promise<Collection<T>> {
  try {
    const db = await dbPromise;
    return db.collection<T>(name);
  } catch (error) {
    console.warn(
      `Using fallback collection for ${name} because MongoDB is unavailable.`,
      error,
    );
    return createFallbackCollection<T>();
  }
}

export { client, dbPromise };
