import 'dotenv/config';
import { createApp } from './app.js';
import { createSeededStore } from './store.js';

const port = Number(process.env.PORT ?? 3001);
const { app } = createApp(createSeededStore({ includeSampleData: false }));

app.listen(port, () => {
  console.log(`Schaid API listening on http://localhost:${port}`);
});
