require('dotenv').config();
const path = require('path');
const express = require('express');
const rsvpRoutes = require('./routes/rsvp');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/', rsvpRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Something went wrong. Please try again.');
});

const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => console.log(`Wedding site on http://localhost:${port}`));
}

module.exports = app;
