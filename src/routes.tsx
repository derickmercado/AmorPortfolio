import type { RouteObject } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';

// Pages are small and load with the app, so nothing shifts while they arrive.
// Only the 3D code (three.js) is split out and loaded on demand.
import ProjectPage from './pages/ProjectPage';
import About from './pages/About';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';
import ProjectsIndex from './pages/ProjectsIndex';

export const routes: RouteObject[] = [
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
];
