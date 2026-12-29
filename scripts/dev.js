// Chạy backend (cổng 3000) và frontend Vite (cổng 5173) cùng lúc bằng một lệnh: npm run dev
const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.join(__dirname, '..')
const children = [
  spawn(process.execPath, ['server.js'], { cwd: path.join(root, 'backend'), stdio: 'inherit' }),
  spawn(process.execPath, [path.join('node_modules', 'vite', 'bin', 'vite.js')], { cwd: path.join(root, 'frontend'), stdio: 'inherit' }),
]
const stop = () => children.forEach((child) => child.kill())
children.forEach((child) => child.on('exit', (code) => { stop(); process.exitCode ||= code || 0 }))
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
