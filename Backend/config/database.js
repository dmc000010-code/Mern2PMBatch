
const mongoose = require("mongoose");

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI is required to connect to MongoDB.");
  }

  await mongoose.connect(uri);
  console.log("MongoDB connected successfully.");
  return mongoose.connection;
}

module.exports = connectDB;