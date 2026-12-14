import mongoose from 'mongoose';
import { config } from '../config.js';
import User from '../models/User.js';
import Zone from '../models/Zone.js';
import Music from '../models/Music.js';

/**
 * ============================================================================
 * SCRIPT DE PEUPLEMENT (SEED) : DONNÉES DE DÉMONSTRATION SOUNDMAP
 * ============================================================================
 * Ce script est idempotent (peut être relancé sans créer de doublons).
 * Il insère des utilisateurs, 3 zones géographiques suisses (GeoJSON)
 * et 6 morceaux musicaux avec votes afin que l'API déployée sur Render
 * affiche immédiatement des données réalistes (pagination, filtres, $aggregate).
 *
 * Usage :
 *   node bin/seed.js
 */

async function upsertUser({ username, password, role }) {
  let user = await User.findOne({ username });
  if (!user) {
    const passwordHash = await User.hashPassword(password);
    user = await User.create({ username, passwordHash, role });
    console.log(`👤 Utilisateur créé : ${username} (${role})`);
  } else {
    console.log(`👤 Utilisateur déjà existant : ${username}`);
  }
  return user;
}

async function upsertZone({ name, description, coordinates, radius, createdBy }) {
  let zone = await Zone.findOne({ name });
  if (!zone) {
    zone = await Zone.create({
      name,
      description,
      location: { type: 'Point', coordinates },
      radius,
      createdBy
    });
    console.log(`📍 Zone créée : ${name} [${coordinates.join(', ')}]`);
  } else {
    console.log(`📍 Zone déjà existante : ${name}`);
  }
  return zone;
}

async function upsertMusic({ title, artist, genre, url, links, zone, postedBy, upvotes, downvotes }) {
  let music = await Music.findOne({ title, artist, zone });
  if (!music) {
    music = await Music.create({
      title,
      artist,
      genre,
      url,
      links,
      zone,
      postedBy,
      upvotes,
      downvotes
    });
    console.log(`🎵 Musique créée : ${title} — ${artist}`);
  } else {
    console.log(`🎵 Musique déjà existante : ${title} — ${artist}`);
  }
  return music;
}

async function seed() {
  try {
    const safeUrl = config.databaseUrl.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
    console.log(`🔄 Connexion à ${safeUrl}...`);
    await mongoose.connect(config.databaseUrl);

    // 1. Utilisateurs de démonstration (1 admin + 2 membres)
    const admin = await upsertUser({
      username: 'admin',
      password: process.env.ADMIN_PASSWORD || 'SoundMapAdmin2026',
      role: 'admin'
    });
    const alice = await upsertUser({
      username: 'alice',
      password: 'password123',
      role: 'user'
    });
    const bob = await upsertUser({
      username: 'bob',
      password: 'password123',
      role: 'user'
    });

    // 2. Zones géographiques réelles en Suisse romande (ordre GeoJSON : [longitude, latitude])
    const heig = await upsertZone({
      name: 'HEIG-VD Cheseaux',
      description: 'Campus de la Haute École d’Ingénierie et de Gestion du Canton de Vaud à Yverdon-les-Bains.',
      coordinates: [6.6594, 46.7787],
      radius: 500,
      createdBy: admin._id
    });

    const pestalozzi = await upsertZone({
      name: 'Place Pestalozzi Yverdon',
      description: 'Cœur historique d’Yverdon-les-Bains et terrasses du centre-ville.',
      coordinates: [6.6412, 46.7785],
      radius: 400,
      createdBy: admin._id
    });

    const ouchy = await upsertZone({
      name: 'Quais d’Ouchy Lausanne',
      description: 'Promenade au bord du lac Léman à Lausanne.',
      coordinates: [6.6267, 46.5067],
      radius: 800,
      createdBy: admin._id
    });

    // 3. Recommandations musicales avec votes communautaires
    const musicsData = [
      {
        title: 'Get Lucky',
        artist: 'Daft Punk',
        genre: 'Electro',
        url: 'https://open.spotify.com/track/69kOkLUCkxIZYexIgSG8a2',
        links: { spotify: 'https://open.spotify.com/track/69kOkLUCkxIZYexIgSG8a2' },
        zone: heig._id,
        postedBy: alice._id,
        upvotes: [alice._id, bob._id, admin._id],
        downvotes: []
      },
      {
        title: 'Around the World',
        artist: 'Daft Punk',
        genre: 'Electro',
        url: 'https://open.spotify.com/track/1pKYYY0dkg23sQQXi0Q5zN',
        links: { spotify: 'https://open.spotify.com/track/1pKYYY0dkg23sQQXi0Q5zN' },
        zone: heig._id,
        postedBy: bob._id,
        upvotes: [alice._id, bob._id],
        downvotes: []
      },
      {
        title: 'Bohemian Rhapsody',
        artist: 'Queen',
        genre: 'Rock',
        url: 'https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv',
        links: { spotify: 'https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv' },
        zone: heig._id,
        postedBy: alice._id,
        upvotes: [bob._id],
        downvotes: [admin._id]
      },
      {
        title: 'Midnight City',
        artist: 'M83',
        genre: 'Synthpop',
        url: 'https://open.spotify.com/track/1eyzqe2QqGZUmfcPZtrIyt',
        links: { spotify: 'https://open.spotify.com/track/1eyzqe2QqGZUmfcPZtrIyt' },
        zone: pestalozzi._id,
        postedBy: bob._id,
        upvotes: [alice._id, admin._id],
        downvotes: []
      },
      {
        title: 'Take Five',
        artist: 'The Dave Brubeck Quartet',
        genre: 'Jazz',
        url: 'https://open.spotify.com/track/1YQWosTIljIvxAgHWTp7KP',
        links: { spotify: 'https://open.spotify.com/track/1YQWosTIljIvxAgHWTp7KP' },
        zone: pestalozzi._id,
        postedBy: alice._id,
        upvotes: [bob._id],
        downvotes: []
      },
      {
        title: 'N.Y. State of Mind',
        artist: 'Nas',
        genre: 'Hip-Hop',
        url: 'https://open.spotify.com/track/0trHOzgyTSwR63g2a2jB3L',
        links: { spotify: 'https://open.spotify.com/track/0trHOzgyTSwR63g2a2jB3L' },
        zone: ouchy._id,
        postedBy: bob._id,
        upvotes: [alice._id, bob._id, admin._id],
        downvotes: []
      }
    ];

    for (const item of musicsData) {
      await upsertMusic(item);
    }

    console.log('✅ Peuplement de la base SoundMap terminé avec succès !');
  } catch (err) {
    console.error('❌ Erreur lors du seed :', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
