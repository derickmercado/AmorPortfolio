import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import '@fontsource-variable/dm-sans';
import './styles/global.css';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';

// Pages are small and load with the app, so nothing shifts while they arrive.
// Only the 3D code (three.js) is split out and loaded on demand.
import ProjectPage from './pages/ProjectPage';
import About from './pages/About';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';
import ProjectsIndex from './pages/ProjectsIndex';

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/projects', element: <ProjectsIndex /> },
      { path: '/projects/:slug', element: <ProjectPage /> },
      { path: '/about', element: <About /> },
      { path: '/contact', element: <Contact /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
