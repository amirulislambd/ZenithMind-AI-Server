import { Document, MongoClient, Collection, Db } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!uri) {
  throw new Error("Missing MONGO_URI/MONGODB_URI environment variable");
}

const client = new MongoClient(uri);

const dbPromise: Promise<Db> = client.connect().then(() => {
  console.log("🍃 Native MongoDB Client connected successfully");
  return client.db("zenith-mind");
});

export type Collections = {
  user: Collection<Document>;
  session: Collection<Document>;
  items: Collection<Document>;
  chats: Collection<Document>;
};

export async function getCollections(): Promise<Collections> {
  const db = await dbPromise;
  return {
    user: db.collection("user"),
    session: db.collection("session"),
    items: db.collection("items"),
    chats: db.collection("chats"),
  };
}

export async function getCollection<T extends Document = Document>(
  name: string,
): Promise<Collection<T>> {
  const db = await dbPromise;
  return db.collection<T>(name);
}

export { client, dbPromise };