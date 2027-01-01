import { ButtonLink, Loading } from './components/basics.jsx';
import { Layout } from './components/Layout.jsx';
import { objects } from './lib/objects.js';
import { useUrl } from './lib/router.jsx';
import { useSession } from './lib/session.jsx';
import { AppointmentFormPage } from './pages/AppointmentForm.jsx';
import { Calendar } from './pages/Calendar.jsx';
import { FormPage } from './pages/FormPage.jsx';
import { Home } from './pages/Home.jsx';
import { ListPage } from './pages/ListPage.jsx';
import { ForgotPassword, Login, SetPassword } from './pages/Login.jsx';
import { RecordPage } from './pages/RecordPage.jsx';

const NotFound = () => (
  <div className="card p-8">
    <h1 className="text-2xl font-bold">Page not found</h1>
    <p className="mt-2 text-soft">The address may be wrong, or the page was removed.</p>
    <ButtonLink className="mt-5" to="/">Go to Home</ButtonLink>
  </div>
);

// Addresses look like /accounts, /accounts/new, /accounts/12 and /accounts/12/edit.
function findPage(path) {
  if (path === '/') return <Home />;
  if (path === '/calendar') return <Calendar />;

  const [, key, second, third, extra] = path.split('/');
  const object = Object.hasOwn(objects, key) ? objects[key] : null;
  if (!object || extra) return <NotFound />;
  const Form = key === 'appointments' ? AppointmentFormPage : FormPage;

  if (!second) return <ListPage key={key} object={object} />;
  if (second === 'new' && !third) return <Form key={path} object={object} />;
  if (!/^\d+$/.test(second)) return <NotFound />;
  if (!third) return <RecordPage key={path} object={object} id={second} />;
  if (third === 'edit') return <Form key={path} object={object} id={second} />;
  return <NotFound />;
}

export function App() {
  const { path } = useUrl();
  const { loading, user } = useSession();

  if (path === '/set-password') return <SetPassword />;
  if (loading) return <Loading />;
  if (!user) return path === '/forgot-password' ? <ForgotPassword /> : <Login />;
  return <Layout>{findPage(path)}</Layout>;
}
