import mongoose from 'mongoose';
import { config } from '../config.js';
import User from '../models/User.js';

/**
 * ============================================================================
 * SCRIPT D'ADMINISTRATION : CRÉATION D'UN COMPTE ADMINISTRATEUR
 * ============================================================================
 * Conforme aux bonnes pratiques du cours ArchiOWeb (subjects/express-auth) :
 * l'inscription publique (POST /api/users) crée toujours un rôle 'user'.
 * Ce script permet de créer ou promouvoir un compte 'admin' en base de données
 * (en local ou sur MongoDB Atlas en passant DATABASE_URL).
 *
 * Usage :
 *   node bin/create-admin.js <username> <password>
 */

const [, , username, password] = process.argv;

if (!username || !password || username.trim().length < 3 || password.length < 4) {
  console.error('❌ Usage : node bin/create-admin.js <username (min 3 car.)> <password (min 4 car.)>');
  process.exit(1);
}

async function createAdmin() {
  try {
    await mongoose.connect(config.databaseUrl);
    const trimmedUsername = username.trim();
    const passwordHash = await User.hashPassword(password);

    const existing = await User.findOne({ username: trimmedUsername });
    if (existing) {
      existing.role = 'admin';
      existing.passwordHash = passwordHash;
      await existing.save();
      console.log(`✅ Utilisateur existant "${trimmedUsername}" promu au rôle admin.`);
    } else {
      await User.create({
        username: trimmedUsername,
        passwordHash,
        role: 'admin'
      });
      console.log(`✅ Compte administrateur "${trimmedUsername}" créé avec succès.`);
    }
  } catch (err) {
    console.error('❌ Erreur lors de la création de l’administrateur :', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
