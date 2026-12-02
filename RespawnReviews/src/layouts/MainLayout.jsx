// src/layouts/MainLayout.jsx
import { Outlet } from 'react-router-dom';
import { Header } from '../components/Header/Header';
import { Footer } from '../components/Footer/Footer';
import { ChatbotWidget } from '../components/Chatbot/ChatbotWidget';
import { PwaBar } from '../components/PwaBar/PwaBar';
import styles from './MainLayout.module.css';

export const MainLayout = () => {
  return (
    <div className={styles.shell}>
      <PwaBar />
      <Header />
      <main className={styles.main}>
        <Outlet />
      </main>

      <Footer />
      <ChatbotWidget />
    </div>
  );
};
