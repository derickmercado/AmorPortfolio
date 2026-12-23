import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import '@fontsource-variable/dm-sans';
import './styles/global.css';
import { routes } from './routes';

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <RouterProvider router={createBrowserRouter(routes)} />
  </StrictMode>
);
// built pages arrive already written (scripts/prerender.mjs); the dev server starts empty
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
