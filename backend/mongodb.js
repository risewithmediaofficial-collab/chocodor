import mongoose from 'mongoose'
import { seedDefaultData } from './models/seed.js'

let isMongoConnected = false

export async function connectMongoDB(retries = 5, delayMs = 3000) {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/chocodor'

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE || 30),
        minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE || 5),
        maxIdleTimeMS: 30000,
        compressors: ['zlib'],
      })
      isMongoConnected = true
      console.log(`🍃 MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`)

      if (process.env.SKIP_SEED !== 'true') {
        // Run automatic seeding for collections
        await seedDefaultData()
        console.log('✅ MongoDB default seed data verified and ready.')
      }
      return conn
    } catch (err) {
      isMongoConnected = false
      if (attempt < retries) {
        console.log(`⏳ MongoDB: Connection attempt ${attempt}/${retries} failed (${err.message}). Retrying in ${delayMs / 1000}s...`)
        await new Promise((res) => setTimeout(res, delayMs))
      } else {
        console.error(`❌ MongoDB: Could not connect to ${uri} after ${retries} attempts (${err.message}).`)
        throw err
      }
    }
  }
}

export function getMongoStatus() {
  return isMongoConnected
}
