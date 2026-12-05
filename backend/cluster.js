import cluster from 'node:cluster'
import os from 'node:os'
import { connectMongoDB } from './mongodb.js'

const numCPUs = Math.max(1, Number(process.env.CLUSTER_WORKERS || Math.min(os.cpus().length, 4)))

if (cluster.isPrimary) {
  console.log(`⚖️ Choco D'or Load Balancer (Primary PID ${process.pid}) starting ${numCPUs} workers...`)

  // Run MongoDB connection & default seed once on primary before forking workers
  await connectMongoDB()

  for (let i = 0; i < numCPUs; i++) {
    cluster.fork({ SKIP_SEED: 'true', WORKER_INDEX: String(i + 1) })
  }

  cluster.on('exit', (worker, code, signal) => {
    console.warn(`⚠️ Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Respawning...`)
    cluster.fork({ SKIP_SEED: 'true' })
  })
} else {
  // Workers start the Express HTTP server on the shared port (OS/Node round-robin load balancing)
  await import('./index.js')
}
