import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { query } from './db';

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

export interface JWTPayload {
  userId: number;
  email: string;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    return null;
  }
}

export async function getUserById(userId: number) {
  const result = await query('SELECT id, email, displayname, createdat FROM "user" WHERE id = $1', [userId]);
  return result.rows[0] || null;
}

export async function getUserByEmail(email: string) {
  const result = await query('SELECT id, email, passwordhash, displayname, createdat FROM "user" WHERE email = $1', [email]);
  return result.rows[0] || null;
}

export async function createUser(email: string, password: string, displayName: string) {
  const passwordHash = await hashPassword(password);
  const result = await query(
    'INSERT INTO "user"(email, passwordhash, displayname) VALUES ($1, $2, $3) RETURNING id, email, displayname, createdat',
    [email, passwordHash, displayName]
  );
  return result.rows[0];
}
