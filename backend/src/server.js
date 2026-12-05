const app = require('./app');
const config = require('./config/env');

app.listen(config.port, () => {
  console.log(`Beyond Marks API listening on port ${config.port}`);
});
