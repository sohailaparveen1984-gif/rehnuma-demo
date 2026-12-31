import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarPlus,
  Home,
  MapPin,
  Phone,
  Stethoscope,
} from 'lucide-react';
import { CustomCursor } from './components/CustomCursor';
import { SectionErrorBoundary } from './components/ErrorBoundary';
import {
  ExpandableActionBar,
  type ExpandableActionBarItem,
} from './components/ExpandableActionBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Preloader } from './components/Preloader';
import {
  AppointmentRecord,
  ContactMessageRecord,
  HOSPITAL_INFO,
  RouteId,
  SEED_APPOINTMENTS,
  SEED_MESSAGES,
} from './data/hospital';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { AppointmentPage } from './pages/AppointmentPage';
import { ContactPage } from './pages/ContactPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { HomePage } from './pages/HomePage';
import { RegistrationPage } from './pages/RegistrationPage';
import { RightsPage } from './pages/RightsPage';
import {
  formatRouteHash,
  parseHashRoute,
  safeLoadJson,
  safeSaveJson,
} from './utils/hospital';

const STORAGE_KEY_APPOINTMENTS = 'rch_demo_appointments_v1';
const STORAGE_KEY_MESSAGES = 'rch_demo_messages_v1';

export default function App() {
  const [route, setRoute] = useState<RouteId>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : 'home'
  );
  const [preselectedDepartment, setPreselectedDepartment] = useState<string>('');
  const [showPreloader, setShowPreloader] = useState<boolean>(true);

  const handlePreloaderComplete = useCallback(() => {
    setShowPreloader(false);
  }, []);

  const [appointments, setAppointments] = useState<AppointmentRecord[]>(() =>
    safeLoadJson<AppointmentRecord[]>(STORAGE_KEY_APPOINTMENTS, SEED_APPOINTMENTS)
  );
  const [messages, setMessages] = useState<ContactMessageRecord[]>(() =>
    safeLoadJson<ContactMessageRecord[]>(STORAGE_KEY_MESSAGES, SEED_MESSAGES)
  );

  useEffect(() => {
    safeSaveJson(STORAGE_KEY_APPOINTMENTS, appointments);
  }, [appointments]);

  useEffect(() => {
    safeSaveJson(STORAGE_KEY_MESSAGES, messages);
  }, [messages]);

  useEffect(() => {
    const syncFromHash = () => {
      const next = parseHashRoute(window.location.hash);
      setRoute(next);
    };
    window.addEventListener('hashchange', syncFromHash);
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#home');
    }
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const navigate = useCallback((nextRoute: RouteId, department?: string) => {
    if (department) {
      setPreselectedDepartment(department);
    }
    const targetHash = formatRouteHash(nextRoute);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  const handleCreateAppointment = useCallback((record: AppointmentRecord) => {
    setAppointments((prev) => [record, ...prev]);
  }, []);

  const handleCreateMessage = useCallback((record: ContactMessageRecord) => {
    setMessages((prev) => [record, ...prev]);
  }, []);

  const handleToggleAppointmentStatus = useCallback((id: string) => {
    setAppointments((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStatus: AppointmentRecord['status'] =
          item.status === 'Scheduled'
            ? 'Confirmed'
            : item.status === 'Confirmed'
              ? 'Completed'
              : 'Scheduled';
        return { ...item, status: nextStatus };
      })
    );
  }, []);

  const handleToggleMessageStatus = useCallback((id: string) => {
    setMessages((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'Open' ? 'Reviewed' : 'Open' }
          : item
      )
    );
  }, []);

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage onNavigate={navigate} />;
      case 'about':
        return <AboutPage onNavigate={navigate} />;
      case 'doctors':
        return <DoctorsPage onNavigate={navigate} />;
      case 'departments':
        return <DepartmentsPage onNavigate={navigate} />;
      case 'appointment':
        return (
          <AppointmentPage
            existingCount={appointments.length}
            initialDepartment={preselectedDepartment}
            onCreateAppointment={handleCreateAppointment}
          />
        );
      case 'facilities':
        return <FacilitiesPage onNavigate={navigate} />;
      case 'rights':
        return <RightsPage onNavigate={navigate} />;
      case 'registration':
        return <RegistrationPage onNavigate={navigate} />;
      case 'contact':
        return (
          <ContactPage
            existingCount={messages.length}
            onCreateMessage={handleCreateMessage}
          />
        );
      case 'admin':
        return (
          <AdminPage
            appointments={appointments}
            messages={messages}
            onToggleAppointmentStatus={handleToggleAppointmentStatus}
            onToggleMessageStatus={handleToggleMessageStatus}
          />
        );
      default:
        return <HomePage onNavigate={navigate} />;
    }
  };

  const pendingMessagesCount = useMemo(
    () => messages.filter((item) => item.status === 'Open').length,
    [messages]
  );

  const toolbarItems = useMemo<ExpandableActionBarItem[]>(
    () => [
      {
        id: 'home',
        label: 'Home',
        icon: <Home className="h-4 w-4" />,
        onClick: () => navigate('home'),
      },
      {
        id: 'doctors',
        label: 'Doctors',
        icon: <Stethoscope className="h-4 w-4" />,
        onClick: () => navigate('doctors'),
      },
      {
        id: 'departments',
        label: 'Departments',
        icon: <Building2 className="h-4 w-4" />,
        onClick: () => navigate('departments'),
      },
      {
        id: 'appointment',
        label: 'Book',
        icon: <CalendarPlus className="h-4 w-4" />,
        onClick: () => navigate('appointment'),
      },
      {
        id: 'call',
        label: 'Call 24x7',
        icon: <Phone className="h-4 w-4" />,
        onClick: () => {
          window.location.href = HOSPITAL_INFO.phones[0].href;
        },
      },
      {
        id: 'contact',
        label: 'Contact',
        icon: <MapPin className="h-4 w-4" />,
        badge: pendingMessagesCount > 0 ? pendingMessagesCount : undefined,
        onClick: () => navigate('contact'),
      },
    ],
    [navigate, pendingMessagesCount]
  );

  return (
    <div
      data-route={route}
      className="relative min-h-screen overflow-x-clip bg-[#F0F7FA] text-[#1A2530]"
    >
      {/* Continuous subtle ambient atmospheric motion behind all routes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="ambient-layer-green absolute -right-32 -top-32 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(196,228,236,0.55),transparent_68%)] will-change-transform" />
        <div className="ambient-layer-mauve absolute -bottom-36 -left-32 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(130,192,204,0.28),transparent_70%)] will-change-transform" />
      </div>

      <CustomCursor />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header currentRoute={route} onNavigate={navigate} />

        <main className="flex-1 overflow-x-clip">
          <div key={route} className="route-transition">
            <SectionErrorBoundary resetKey={route}>
              {renderPage()}
            </SectionErrorBoundary>
          </div>
        </main>

        <Footer onNavigate={navigate} />
      </div>

      <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 sm:bottom-5">
        <ExpandableActionBar
          items={toolbarItems}
          activeId={route}
          size="md"
        />
      </div>

      {showPreloader && <Preloader onComplete={handlePreloaderComplete} />}
    </div>
  );
}
