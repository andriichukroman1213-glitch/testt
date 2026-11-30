//const http = require('http');
//const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(helmet());
app.use(limiter);

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100 
});

const PORT = process.env.PORT || 1213;
const HOST = 'localhost'

app.get('/', (req, res) => {
    res.render('index')
});

app.get('/about', (req, res) => {
    res.render('about')
});

app.get('/user/:username', (req, res) => {
    res.render('user', {username: req.params.username})
});

app.listen(process.env.PORT, () => {
    console.log(`server is start: http://:${PORT}`)
});