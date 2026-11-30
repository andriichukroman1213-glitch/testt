//const http = require('http');
//const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

app.use(limiter);

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(helmet());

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

app.listen(1213, () => {
    console.log(`server is start: http://${HOST}:${PORT}`)
});

/*let server = http.createServer((req, res) => { 
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'})
    
    const stream = fs.createReadStream('./templates/index.html')
    stream.pipe(res)
});

server.listen(PORT, HOST, () => {
    console.log(`server is start: http://${HOST}:${PORT}`)
})*/