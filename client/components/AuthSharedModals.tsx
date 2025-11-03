import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAllUsers, getCurrentUser, registerUser, loginUser, logoutUser, addInvite, acceptInvite, getUserById } from '@/lib/auth';
import { toast } from 'sonner';

export default function AuthSharedModals() {
  const [allUsers, setAllUsers] = useState(getAllUsers());
  const [currentUser, setCurrentUser] = useState(getCurrentUser());
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login'|'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSharedOpen, setIsSharedOpen] = useState(false);

  useEffect(() => {
    setAllUsers(getAllUsers());
    setCurrentUser(getCurrentUser());
  }, []);

  const doLoginOrRegister = () => {
    if (authMode === 'login') {
      const res = loginUser(username, password);
      if (!res.success) toast.error(res.message || 'Erro ao entrar');
      else { setCurrentUser(res.user); setAllUsers(getAllUsers()); setIsAuthOpen(false); toast.success('Conectado'); }
    } else {
      const res = registerUser(username, password);
      if (!res.success) toast.error(res.message || 'Erro ao registrar');
      else { setCurrentUser(res.user); setAllUsers(getAllUsers()); setIsAuthOpen(false); toast.success('Registrado e conectado'); }
    }
  };

  return (
    <div className="fixed right-4 top-4 z-50">
      <div className="flex gap-2">
        {!currentUser ? (
          <>
            <Button onClick={() => { setAuthMode('login'); setIsAuthOpen(true); }} size="sm" variant="outline">Entrar</Button>
            <Button onClick={() => { setAuthMode('register'); setIsAuthOpen(true); }} size="sm">Registrar</Button>
          </>
        ) : (
          <>
            <Button onClick={() => setIsSharedOpen(true)} size="sm" variant="outline">Casa Compartilhada</Button>
            <Button onClick={() => { logoutUser(); setCurrentUser(null); setAllUsers(getAllUsers()); toast.success('Desconectado'); }} size="sm">Sair ({currentUser.username})</Button>
          </>
        )}
      </div>

      {/* Auth Dialog */}
      {isAuthOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded shadow-md w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">{authMode === 'login' ? 'Entrar' : 'Registrar'}</h3>
            <Input placeholder="Usuário" value={username} onChange={(e: any) => setUsername(e.target.value)} className="mb-2" />
            <Input placeholder="Senha" type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} className="mb-4" />
            <div className="flex gap-2">
              <Button onClick={doLoginOrRegister} className="flex-1">{authMode === 'login' ? 'Entrar' : 'Registrar'}</Button>
              <Button variant="outline" onClick={() => setIsAuthOpen(false)}>Cancelar</Button>
            </div>
          </div>
        </div>
      )}

      {/* Shared House Dialog */}
      {isSharedOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded shadow-md w-full max-w-lg max-h-[80vh] overflow-auto">
            <h3 className="text-lg font-bold mb-4">Casa Compartilhada</h3>
            {!currentUser && <p className="text-gray-600">Faça login para usar a casa compartilhada.</p>}
            {currentUser && (
              <div>
                <p className="text-sm text-gray-600 mb-2">Usuários cadastrados:</p>
                <div className="grid grid-cols-1 gap-2">
                  {allUsers.filter(u => u.id !== currentUser.id).map(u => (
                    <div key={u.id} className="flex items-center justify-between p-2 border rounded">
                      <div>{u.username}</div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => {
                          const res = addInvite(u.id, currentUser.id);
                          if (!res.success) toast.error(res.message || 'Erro ao enviar convite');
                          else toast.success('Convite enviado');
                          setAllUsers(getAllUsers());
                        }}>Convidar</Button>
                        <Button size="sm" onClick={() => {
                          const acc = acceptInvite(currentUser.id, u.id);
                          if (acc.success) { toast.success('Agora são colegas de casa'); setAllUsers(getAllUsers()); setCurrentUser(getCurrentUser()); } else toast.error(acc.message || 'Erro');
                        }}>Adicionar</Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <p className="text-sm text-gray-600 mb-2">Convites recebidos:</p>
                  {currentUser.invites.length === 0 && <p className="text-sm text-gray-500">Nenhum convite</p>}
                  {currentUser.invites.map((inv: any) => (
                    <div key={inv.fromId} className="flex items-center justify-between p-2 border rounded">
                      <div>{inv.fromUsername}</div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => { const res = acceptInvite(currentUser.id, inv.fromId); if (res.success) { setAllUsers(getAllUsers()); setCurrentUser(getCurrentUser()); toast.success('Convite aceito'); } else toast.error(res.message || 'Erro'); }}>Aceitar</Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <p className="text-sm text-gray-600 mb-2">Seus colegas de casa:</p>
                  {currentUser.roommates.length === 0 && <p className="text-sm text-gray-500">Nenhum</p>}
                  {currentUser.roommates.map((rid: string) => {
                    const ru = getUserById(rid);
                    return (<div key={rid} className="p-2 border rounded mb-2">{ru?.username || '—'}</div>);
                  })}
                </div>

                <div className="mt-4 flex justify-end">
                  <Button onClick={() => setIsSharedOpen(false)}>Fechar</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
