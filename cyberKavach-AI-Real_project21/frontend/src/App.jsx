import { useEffect, useState } from "react";
import { api } from "./api.js";
import { Footer, Navbar } from "./components/Layout.jsx";
import { Spinner } from "./components/ui.jsx";
import Landing from "./pages/Landing.jsx";
import Auth from "./pages/Auth.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Scanner from "./pages/Scanner.jsx";
import BulkScan from "./pages/BulkScan.jsx";
import QrScanner from "./pages/QrScanner.jsx";
import EmailAnalyzer from "./pages/EmailAnalyzer.jsx";
import LeakScanner from "./pages/LeakScanner.jsx";
import Assistant from "./pages/Assistant.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import Tools from "./pages/Tools.jsx";
import Learn from "./pages/Learn.jsx";

// Very small "hash router": the page is chosen from the text after # in the address.
function useRoute() {
  const read = () => window.location.hash.replace(/^#/, "") || "/";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const change = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return route;
}

const TITLES = {
  "/": "CyberKavach AI — Think before you click",
  "/login": "Log in — CyberKavach AI",
  "/register": "Create account — CyberKavach AI",
  "/dashboard": "Dashboard — CyberKavach AI",
  "/url-scanner": "URL Scanner — CyberKavach AI",
  "/message-scanner": "Message Scanner — CyberKavach AI",
  "/bulk-scan": "Bulk Link Checker — CyberKavach AI",
  "/qr-scanner": "QR Code Scanner — CyberKavach AI",
  "/email-analyzer": "Email Spoof Analyzer — CyberKavach AI",
  "/leak-scanner": "Leak & IOC Scanner — CyberKavach AI",
  "/assistant": "Safety Assistant — CyberKavach AI",
  "/tools": "Security Tools — CyberKavach AI",
  "/learn": "Cyber Awareness — CyberKavach AI",
  "/about": "About — CyberKavach AI",
  "/contact": "Contact — CyberKavach AI",
};

export default function App() {
  const route = useRoute();
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api("/auth/me").then((data) => setUser(data.user)).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    const base = TITLES[route];
    document.title = base || "Page not found — CyberKavach AI";
  }, [route]);

  if (user === undefined) return <div className="grid min-h-screen place-items-center"><Spinner label="Loading" /></div>;

  const pages = {
    "/": <Landing user={user} />,
    "/login": <Auth key="login" mode="login" onUser={setUser} />,
    "/register": <Auth key="register" mode="register" onUser={setUser} />,
    "/dashboard": user ? <Dashboard onUser={setUser} /> : <Auth key="gate" mode="login" onUser={setUser} stay />,
    "/url-scanner": <Scanner key="url" kind="url" user={user} />,
    "/message-scanner": <Scanner key="message" kind="message" user={user} />,
    "/bulk-scan": <BulkScan user={user} />,
    "/qr-scanner": <QrScanner user={user} />,
    "/email-analyzer": <EmailAnalyzer />,
    "/leak-scanner": <LeakScanner />,
    "/assistant": <Assistant />,
    "/tools": <Tools />,
    "/learn": <Learn />,
    "/about": <About />,
    "/contact": <Contact user={user} />,
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar route={route} user={user} onUser={setUser} />
      <main key={route} className="animate-rise mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {pages[route] || (
          <div className="py-24 text-center">
            <p className="text-6xl font-extrabold text-cyan-300">404</p>
            <h1 className="mt-2 text-3xl font-bold">Page not found</h1>
            <p className="mt-2 text-slate-400">The page you are looking for does not exist.</p>
            <a className="mt-6 inline-block rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3 text-sm font-semibold" href="#/">Go home</a>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
