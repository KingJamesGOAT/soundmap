import jwt from 'jsonwebtoken';
import { WSServerPubSub, WSServerError } from 'wsmini';
import { config } from '../config.js';

/**
 * ============================================================================
 * MODULE WEBSOCKET TEMPS RÉEL (wsmini — Cours DevMobil / Nicolas Chabloz)
 * ============================================================================
 * Gère les connexions WebSocket sur le chemin `/ws` du serveur HTTP Express :
 * - Authentification optionnelle par jeton JWT (lecture publique autorisée,
 *   publication dans le chat réservée aux utilisateurs authentifiés).
 * - Canal PubSub `soundmap` (serveur -> clients) : diffuse en temps réel les
 *   créations, modifications, suppressions et votes sur les musiques et zones.
 * - Canal PubSub `chat` (clients <-> serveur) : mini-chat temps réel par zone.
 * - RPC `ping` : vérification simple de la connexion WebSocket.
 */

let wsServer = null;

/**
 * Initialise et démarre le serveur WebSocket WsMini attaché au serveur HTTP Express.
 *
 * @param {import('http').Server} httpServer - Serveur HTTP créé par bin/start.js
 * @returns {WSServerPubSub} Instance active du serveur WebSocket
 */
export function startWebSocketServer(httpServer) {
  wsServer = new WSServerPubSub({
    origins: '*',
    logLevel: process.env.NODE_ENV === 'test' ? 'none' : 'warn',
    authCallback: (token) => {
      // Connexion anonyme autorisée en lecture seule (pour suivre la carte et les votes en direct)
      if (!token) {
        return { authenticated: false, username: 'Invité', role: 'guest' };
      }

      try {
        const payload = jwt.verify(token, config.jwtSecret);
        return {
          authenticated: true,
          userId: String(payload.sub || payload.userId),
          username: payload.username || 'Utilisateur',
          role: payload.role || payload.scope || 'user'
        };
      } catch {
        // Jeton invalide ou expiré -> connexion refusée
        return false;
      }
    }
  });

  // Canal PubSub des événements de l'API (seul le serveur peut publier)
  wsServer.addChannel('soundmap', { usersCanPub: false });

  // Canal PubSub du chat en direct par zone (seuls les utilisateurs authentifiés peuvent écrire)
  wsServer.addChannel('chat', {
    usersCanPub: true,
    hookPub: (msg, clientMetadata) => {
      if (!clientMetadata?.authenticated) {
        throw new WSServerError('Vous devez être connecté pour envoyer un message dans le chat.');
      }

      const text = typeof msg?.text === 'string' ? msg.text.trim() : '';
      const zoneId = typeof msg?.zoneId === 'string' ? msg.zoneId.trim() : '';

      if (!zoneId) {
        throw new WSServerError('Identifiant de zone requis pour publier dans le chat.');
      }
      if (!text || text.length > 300) {
        throw new WSServerError('Le message doit contenir entre 1 et 300 caractères.');
      }

      return {
        time: Date.now(),
        zoneId,
        userId: clientMetadata.userId,
        user: clientMetadata.username,
        text
      };
    }
  });

  // RPC simple de vérification de santé WebSocket
  wsServer.addRpc('ping', () => ({ status: 'ok', time: Date.now() }));

  wsServer.start({ server: httpServer, path: '/ws' });
  return wsServer;
}

/**
 * Diffuse un événement temps réel à tous les clients abonnés au canal `soundmap`.
 * Sans effet (no-op) si le serveur WebSocket n'est pas démarré (ex: durant les tests REST Supertest).
 *
 * @param {object} event - Objet événement (ex: { type: 'music:voted', zoneId, musicId, score })
 */
export function publishEvent(event) {
  if (!wsServer) return;
  try {
    wsServer.pub('soundmap', {
      ...event,
      timestamp: Date.now()
    });
  } catch {
    // Ne jamais faire échouer une requête HTTP REST si un broadcast WebSocket échoue
  }
}

/**
 * Ferme proprement le serveur WebSocket lors de l'arrêt du serveur HTTP.
 */
export function closeWebSocketServer() {
  if (wsServer) {
    wsServer.close();
    wsServer = null;
  }
}
