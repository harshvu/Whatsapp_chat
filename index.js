const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const qrcode = require("qrcode-terminal");
const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");

const app = express();
app.use(express.json());
app.use(cors());

const upload = multer({ dest: "uploads/" });

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    headless: true,
    args: ["--no-sandbox"]
  }
});

client.on("qr", qr => {
  console.log("Scan QR:");
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("WhatsApp Ready");
});

client.initialize();

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay() {
  return Math.floor(Math.random() * (30000 - 10000 + 1)) + 10000;
}

/* SINGLE TEXT */
app.post("/send-text", async (req, res) => {
  try {
    const { number, message } = req.body;

    if (!number || !message) {
      return res.status(400).json({ error: "number and message required" });
    }

    const chatId = `${number}@c.us`;

    const isRegistered = await client.isRegisteredUser(chatId);

    if (!isRegistered) {
      return res.status(400).json({
        error: "Number is not on WhatsApp"
      });
    }

    await client.sendMessage(chatId, message);

    res.json({
      success: true,
      message: "Sent successfully"
    });

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

/* SINGLE MEDIA */
app.post("/send-media", upload.single("file"), async (req, res) => {
  try {
    const { number, caption } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: "File required" });
    }

    const chatId = `${number}@c.us`;

    const fileData = fs.readFileSync(req.file.path, {
      encoding: "base64"
    });

    const media = new MessageMedia(
      req.file.mimetype,          // image/png
      fileData,                  // base64
      req.file.originalname      // real filename
    );

    await client.sendMessage(chatId, media, {
      caption: caption || ""
    });

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

/* BULK TEXT */
app.post("/bulk-text", async (req, res) => {
  try {
    const { numbers, message } = req.body;

    for (let number of numbers) {
      const chatId = `${number}@c.us`;

      await client.sendMessage(chatId, message);

      await delay(randomDelay());
    }

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* BULK MEDIA */
app.post("/bulk-media", upload.single("file"), async (req, res) => {
  try {
    const numbers = JSON.parse(req.body.numbers);
    const caption = req.body.caption;

    const media = MessageMedia.fromFilePath(req.file.path);

    for (let number of numbers) {
      const chatId = `${number}@c.us`;

      await client.sendMessage(chatId, media, {
        caption
      });

      await delay(randomDelay());
    }

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(5000, () => {
  console.log("API running on port 5000");
});