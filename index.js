const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100 
});

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(helmet());
app.use(limiter);

const PORT = process.env.PORT || 3000

app.get('/', (req, res) => {
    res.render('index')
});

app.get('/about', (req, res) => {
    res.render('about')
});

app.get('/user/:username', (req, res) => {
    res.render('user', {username: req.params.username})
});

app.listen(PORT, () => {
    console.log(`server is start: http://:${PORT}`)
});
