// server.js
const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, { cors: { origin: "*" } });

app.use(express.json());

// Veritabanı (Hafızada tutulur)
let db = {
    users: {}, // { username: { password, code, isAdmin } }
    bans: []
};

// --- ADMIN API (admin.py Buraya Bağlanacak) ---
app.get('/api/admin/data', (req, res) => res.json(db));

app.post('/api/admin/ban', (req, res) => {
    const { username } = req.body;
    if (!db.bans.includes(username)) db.bans.push(username);
    res.json({ success: true });
});

app.post('/api/admin/unban', (req, res) => {
    const { username } = req.body;
    db.bans = db.bans.filter(u => u !== username);
    res.json({ success: true });
});

app.post('/api/admin/set-admin', (req, res) => {
    const { username, status } = req.body;
    if (db.users[username]) db.users[username].isAdmin = status;
    res.json({ success: true });
});

app.post('/api/admin/restart', (req, res) => {
    // Sunucuyu sıfırla / yeniden başlat
    db.users = {};
    db.bans = [];
    res.json({ success: true, message: "Sunucu hafızası sıfırlandı!" });
});

// --- CANLI SOSYAL & ARAMA BAĞLANTISI (EXE & APK İÇİN) ---
io.on('connection', (socket) => {
    socket.on('register', (data) => {
        if (db.bans.includes(data.username)) return socket.emit('banned');
        
        if (!db.users[data.username]) {
            db.users[data.username] = {
                password: data.password,
                code: 'NC-' + Math.floor(1000 + Math.random() * 9000),
                isAdmin: false
            };
        }
        socket.username = data.username;
        socket.join(data.username);
        io.emit('online_users', Object.keys(db.users));
    });

    socket.on('private_msg', (data) => {
        io.to(data.target).emit('receive_msg', data);
    });

    socket.on('call_signal', (data) => {
        io.to(data.target).emit('incoming_call', data);
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log(`Sunucu ${PORT} portunda aktif!`));