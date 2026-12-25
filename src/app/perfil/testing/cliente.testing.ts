import { fakeJwt, futureExp } from '../../core/auth/testing';
import { ClientePerfil } from '../services/cliente-perfil.service';

export function perfilCliente(overrides: Partial<ClientePerfil> = {}): ClientePerfil {
  return {
    id: 3,
    email: 'ana@foodies.com',
    telefono: '2235550000',
    rol: 'ROLE_CLIENTE',
    nombre: 'Ana',
    apellido: 'Gómez',
    ...overrides,
  };
}

export const CLIENTE_TOKEN = fakeJwt({
  sub: 'ana@foodies.com',
  usuarioId: 3,
  roles: ['ROLE_CLIENTE'],
  exp: futureExp(),
});
