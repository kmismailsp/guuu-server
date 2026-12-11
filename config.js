/*
  PORTFOLIO CONFIG
  ----------------
  This file holds every setting of the site. You normally don't edit it by hand:
  open the control panel (tap the last word of the contact message 9 times, then enter the password), change things,
  then press "Download config.js" on the Data tab and replace this file with it.
*/
window.SITE_CONFIG = {
  "configVersion": "1.5.0",
  "resetKeys": ["contact.links"],
  "adminButton": false,
  "meta": {
    "title": "Creative Designer Portfolio"
  },
  "theme": {
    "bg": "#0C0507",
    "surface": "#170A0D",
    "accent": "#E4202F",
    "glow": "#FF4B3A",
    "text": "#FFF2EE",
    "muted": "#C9A8A5",
    "headingFont": "Plus Jakarta Sans",
    "bodyFont": "Mulish",
    "headingWeight": 700,
    "radius": 36
  },
  "bgfx": {
    "enabled": true,
    "base": "#3D1015",
    "c1": "#5A1128",
    "c2": "#3A1704",
    "c3": "#541B23",
    "speed": 1,
    "grain": 6,
    "dim": 16
  },
  "effects": {
    "cursorDot": true,
    "dotSize": 10,
    "dotColor": "#FFF2EE",
    "cursorGlow": true,
    "cursorSize": 620,
    "cursorIntensity": 36,
    "cardGlow": true,
    "cardGlowIntensity": 55,
    "pointerParallax": true
  },
  "anim": {
    "enabled": true,
    "respectReducedMotion": false,
    "speed": 1,
    "distance": 48,
    "stagger": 130,
    "heroDrift": 70,
    "heroFade": 55
  },
  "gate": {
    "enabled": true,
    "sub": "Portfolio",
    "title": "Creative Designer",
    "hint": "Best with sound on",
    "enter": "Enter",
    "silent": "Enter without sound"
  },
  "sound": {
    "enabled": true,
    "button": true,
    "volume": 55,
    "reveal": true,
    "scroll": true,
    "ui": true
  },
  "layout": {
    "maxWidth": 1280,
    "spacing": 120
  },
  "sections": [
    { "id": "hero", "visible": true },
    { "id": "about", "visible": true },
    { "id": "thumbs", "visible": true },
    { "id": "logos", "visible": true },
    { "id": "contact", "visible": true }
  ],
  "hero": {
    "height": 100,
    "bg": "assets/img/hero-bg.webp",
    "bgX": 50,
    "bgY": 50,
    "tint": 80,
    "glow": 50,
    "char": "assets/img/character.webp",
    "charSize": 114,
    "charX": 4,
    "charY": 11,
    "charFade": 30,
    "charBrightness": 100,
    "charContrast": 100,
    "charSaturation": 100,
    "charHue": 0,
    "charGlow": 0,
    "title": "Creative\nDesigner",
    "textTop": "Great designs should stand out among other designs.",
    "textBottom": "It shouldn't have to be exactly like other designs. It needs its own identity."
  },
  "about": {
    "title": "Learn about who you are seeing",
    "body": "I've been designing for over 2 years, mostly focused on Minecraft-related work. What matters most to me is actually listening. I don't make designs that are the same as others. I try to make them stand out."
  },
  "thumbs": {
    "label": "Thumbnails",
    "items": [
      { "src": "assets/img/thumb-1.webp", "alt": "Thumbnail 1" },
      { "src": "assets/img/thumb-2.webp", "alt": "Thumbnail 2" },
      { "src": "assets/img/thumb-3.webp", "alt": "Thumbnail 3" },
      { "src": "assets/img/thumb-4.webp", "alt": "Thumbnail 4" },
      { "src": "assets/img/thumb-5.webp", "alt": "Thumbnail 5" },
      { "src": "assets/img/thumb-6.webp", "alt": "Thumbnail 6" }
    ],
    "speed": 32,
    "direction": "left",
    "pauseOnHover": true,
    "cardWidth": 520,
    "cardWidthMobile": 60,
    "gap": 24,
    "lightbox": true
  },
  "logos": {
    "label": "Logos",
    "items": [
      { "src": "assets/img/logo-1.webp", "alt": "Logo 1" },
      { "src": "assets/img/logo-2.webp", "alt": "Logo 2" },
      { "src": "assets/img/logo-3.webp", "alt": "Logo 3" },
      { "src": "assets/img/logo-4.webp", "alt": "Logo 4" },
      { "src": "assets/img/logo-5.webp", "alt": "Logo 5" }
    ],
    "speed": 28,
    "direction": "right",
    "pauseOnHover": true,
    "cardWidth": 290,
    "cardWidthMobile": 44,
    "gap": 24,
    "lightbox": true
  },
  "contact": {
    "text": "That's mostly all about me. Looking forward to working with ya.",
    "magic": {
      "enabled": true,
      "button": "Click to see a magic trick",
      "heading": "Hire me or you are Gay!",
      "back": "Back",
      "image": "assets/img/magic.webp",
      "sound": "assets/audio/gay.mp3"
    },
    "links": [
      { "label": "Facebook", "type": "link", "url": "https://www.facebook.com/profile.php?id=61597214375100", "visible": true },
      { "label": "X", "type": "link", "url": "https://x.com/onpoint995", "visible": true },
      { "label": "WhatsApp", "type": "qr", "image": "assets/img/whatsapp-qr.webp", "title": "Scan this in the WhatsApp scanner to message me", "note": "", "phone": "01723565326", "waNumber": "8801723565326", "visible": true },
      { "label": "Gmail", "type": "text", "value": "onpoint295@gmail.com", "title": "My Gmail", "visible": true }
    ]
  }
};
