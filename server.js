const { app } = require('./src/app');

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log('Banque API Node.js démarrée sur http://localhost:' + port);
});
