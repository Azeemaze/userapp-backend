const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const couchbase = require('couchbase');
const jwt = require('jsonwebtoken');
const SECRET_KEY = "my_secret_key";

const app = express();
// app.use(cors());
app.use(cors({
  origin: 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json());
app.use(bodyParser.json());

const clusterConnStr = "couchbase://127.0.0.1";
const username = "Administrator";
const password = "Kl21aa0353@";
const bucketName = "myBucket";

let collection;

async function connectDB() {
  try {
    const cluster = await couchbase.connect(clusterConnStr, {
      username,
      password
    });

    const bucket = cluster.bucket(bucketName);

    // Couchbase 6.6.3 → correct
    collection = bucket.defaultCollection();

    console.log("Connected to Couchbase 6.6.3");
  } catch (err) {
    console.log("Connection failed:", err);
  }
}

connectDB();

app.post('/login', async (req, res) => {
  const { username, password } = req.body;

  //   const docId = `login_${Date.now()}`;
  const docId = `user`

  try {
    // await collection.insert(docId, { username, password, createdAt: new Date() });

    // res.json({ success: true, id: docId });
    const result = await collection.get(docId);
    const savedUser = result.value;

    // Validate username & password
    if (savedUser.username === username && savedUser.password === password) {
      //   return res.json({ success: true, message: "Login successful" });
      const token = jwt.sign(
        { username: savedUser.username },
        "my_secret_key",
        { expiresIn: "1h" }
      );

      return res.json({
        success: true,
        message: "Login successful",
        token
      });

    } else {
      return res.status(401).json({ success: false, message: "Invalid username or password" });
    }

  } catch (err) {
    console.log(err);
    if (err instanceof couchbase.DocumentNotFoundError) {
      return res.status(404).json({ error: "User document not found" });
    }
    res.status(500).json({ error: err });

  }
});


app.post('/create-user', async (req, res) => {
  const { username, password } = req.body;

  const docId = `user`;

  try {
    await collection.insert(docId, { username, password });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err });
  }
});

// function authMiddleware(req, res, next) {
//   const token = req.headers['authorization'];

//   if (!token)
//     return res.status(401).json({ error: "Token missing" });

//   try {
//     const decoded = jwt.verify(token, SECRET_KEY);
//     req.user = decoded;
//     next();
//   } catch(err) {
//     return res.status(401).json({ error: "Invalid token" });
//   }
// }
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader)
    return res.status(401).json({ error: "Token missing" });

  const token = authHeader.split(' ')[1]; // ✅ remove "Bearer"

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

app.get('/home-data', authMiddleware, (req, res) => {
  res.json({ message: "Welcome " + req.user.username });
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));
