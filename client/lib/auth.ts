export type PropertySnapshot = {
  id: string;
  nome: string;
  imagem?: string;
  valor?: string;
  m2?: string;
  localizacao?: string;
  link?: string;
  quartos?: string;
  garagem?: string;
  site?: string;
};

export type Invite = { fromId: string; fromUsername: string };

export type Match = { property: PropertySnapshot; withUserId?: string };

export type User = {
  id: string;
  username: string;
  password: string;
  likedProperties: PropertySnapshot[];
  dislikedProperties: PropertySnapshot[];
  invites: Invite[];
  roommates: string[]; // user ids
  matches: Match[];
};

const USERS_KEY = 'app_users_v1';
const CURRENT_USER_KEY = 'app_current_user_id_v1';

const readUsers = (): User[] => {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as User[];
  } catch (e) {
    console.error('readUsers error', e);
    return [];
  }
};

const writeUsers = (users: User[]) => {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    if (typeof window !== 'undefined' && window?.dispatchEvent) {
      try { window.dispatchEvent(new Event('app-users-updated')); } catch (e) { /* ignore */ }
    }
  } catch (e) {
    console.error('writeUsers error', e);
  }
};

export function getAllUsers(): User[] {
  return readUsers();
}

export function getUserById(id: string): User | undefined {
  return readUsers().find(u => u.id === id);
}

export function getCurrentUser(): User | null {
  const id = localStorage.getItem(CURRENT_USER_KEY);
  if (!id) return null;
  return getUserById(id) || null;
}

export function setCurrentUserId(id: string | null) {
  if (id) localStorage.setItem(CURRENT_USER_KEY, id);
  else localStorage.removeItem(CURRENT_USER_KEY);
}

export function registerUser(username: string, password: string): { success: boolean; message?: string; user?: User } {
  const users = readUsers();
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    return { success: false, message: 'Usuário já existe' };
  }
  const newUser: User = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    username,
    password,
    likedProperties: [],
    dislikedProperties: [],
    invites: [],
    roommates: [],
    matches: [],
  };
  users.push(newUser);
  writeUsers(users);
  setCurrentUserId(newUser.id);
  return { success: true, user: newUser };
}

export function loginUser(username: string, password: string): { success: boolean; message?: string; user?: User } {
  const users = readUsers();
  const u = users.find(x => x.username.toLowerCase() === username.toLowerCase());
  if (!u) return { success: false, message: 'Usuário não encontrado' };
  if (u.password !== password) return { success: false, message: 'Senha inválida' };
  setCurrentUserId(u.id);
  return { success: true, user: u };
}

export function logoutUser() {
  setCurrentUserId(null);
}

export function addInvite(toUserId: string, fromUserId: string): { success: boolean; message?: string } {
  const users = readUsers();
  const to = users.find(u => u.id === toUserId);
  const from = users.find(u => u.id === fromUserId);
  if (!to || !from) return { success: false, message: 'Usuário inválido' };
  if (to.invites.some(i => i.fromId === fromUserId)) return { success: false, message: 'Convite já enviado' };
  to.invites.push({ fromId: fromUserId, fromUsername: from.username });
  writeUsers(users);
  return { success: true };
}

export function acceptInvite(userId: string, fromUserId: string): { success: boolean; message?: string } {
  const users = readUsers();
  const user = users.find(u => u.id === userId);
  const from = users.find(u => u.id === fromUserId);
  if (!user || !from) return { success: false, message: 'Usuário inválido' };
  // remove invite
  user.invites = user.invites.filter(i => i.fromId !== fromUserId);
  // create roommate relation both ways
  if (!user.roommates.includes(fromUserId)) user.roommates.push(fromUserId);
  if (!from.roommates.includes(userId)) from.roommates.push(userId);
  writeUsers(users);
  return { success: true };
}

export function addMatchBetweenUsers(userAId: string, userBId: string, property: PropertySnapshot) {
  const users = readUsers();
  const a = users.find(u => u.id === userAId);
  const b = users.find(u => u.id === userBId);
  if (!a || !b) return;
  // check existing match by property equality and roommate
  const alreadyA = a.matches.some(m => propertiesEqual(m.property, property) && m.withUserId === userBId);
  const alreadyB = b.matches.some(m => propertiesEqual(m.property, property) && m.withUserId === userAId);
  if (!alreadyA) a.matches.push({ property, withUserId: userBId });
  if (!alreadyB) b.matches.push({ property, withUserId: userAId });
  writeUsers(users);
}

function normalize(s?: string) {
  if (!s) return '';
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function propertiesEqual(a: PropertySnapshot, b: PropertySnapshot) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.link && b.link && normalize(a.link) === normalize(b.link)) return true;
  const na = normalize(a.nome || '');
  const nb = normalize(b.nome || '');
  const la = normalize(a.localizacao || '');
  const lb = normalize(b.localizacao || '');
  const va = normalize(a.valor || '');
  const vb = normalize(b.valor || '');
  if (na && nb && la && lb) {
    // if nome and localizacao match, consider equal
    if (na === nb && la === lb) return true;
  }
  // fallback compare nome+valor
  if (na && nb && va && vb && na === nb && va === vb) return true;
  return false;
}

export function addLikeForUser(userId: string, property: PropertySnapshot): string[] {
  const users = readUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return [];
  let createdMatches: string[] = [];
  const alreadyLiked = user.likedProperties.some(p => propertiesEqual(p, property));
  if (!alreadyLiked) {
    user.likedProperties.push(property);
    // ensure it's removed from disliked
    user.dislikedProperties = user.dislikedProperties.filter(p => !propertiesEqual(p, property));
    // check roommates for matches
    if (user.roommates && user.roommates.length > 0) {
      for (const rmId of user.roommates) {
        const other = users.find(u => u.id === rmId);
        if (!other) continue;
        const matchExistsInOther = other.likedProperties.some(p => propertiesEqual(p, property));
        if (matchExistsInOther) {
          addMatchBetweenUsers(userId, rmId, property);
          createdMatches.push(rmId);
        }
      }
    }
    writeUsers(users);
  }
  return createdMatches;
}

export function addDislikeForUser(userId: string, property: PropertySnapshot) {
  const users = readUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return;
  if (!user.dislikedProperties.some(p => p.id === property.id)) {
    user.dislikedProperties.push(property);
    // ensure it's removed from liked
    user.likedProperties = user.likedProperties.filter(p => p.id !== property.id);
    writeUsers(users);
  }
}

export function getUserLikes(userId: string): PropertySnapshot[] {
  const u = getUserById(userId);
  return u ? u.likedProperties : [];
}

export function getUserDislikes(userId: string): PropertySnapshot[] {
  const u = getUserById(userId);
  return u ? u.dislikedProperties : [];
}

export function getUserMatches(userId: string): Match[] {
  const u = getUserById(userId);
  // migrate legacy matches (if any) to new shape
  if (!u) return [];
  const migrated = u.matches.map((m: any) => {
    if (m && m.property) return m as Match;
    // legacy: property snapshot directly
    return { property: m as PropertySnapshot } as Match;
  });
  return migrated;
}
