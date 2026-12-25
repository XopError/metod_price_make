// Подключаем vite
import { defineConfig } from 'vite';
// Подключаем plugin-react
import react from '@vitejs/plugin-react';
// Делаем это основным экспортом файла
export default defineConfig({
  // Поле: plugins
  plugins: [react()],
  // Поле: server
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
// Завершаем текущий блок
});
