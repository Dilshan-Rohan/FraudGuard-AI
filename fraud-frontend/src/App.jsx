
import { useState } from 'react';
import Transactions from './Transactions';
import FraudDetection from './FraudDetection';
import Overview from './Overview';
import Analytics from './Analytics';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('Overview');

  const navItems = [
    { name: 'Overview', icon: '◫' },
    { name: 'Transactions', icon: '▤' },
    { name: 'Fraud Detection', icon: '◈' },
    { name: 'Analytics', icon: '▥' },
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">🛡️</span>
          <div>
            <h2>FraudGuard<span>AI</span></h2>
            <small>INTELLIGENCE PLATFORM</small>
          </div>
        </div>

        <p className="menu-label">WORKSPACE</p>

        {navItems.map(item => (
          <button
            key={item.name}
            className={`nav-item ${activeTab === item.name ? 'active' : ''}`}
            onClick={() => setActiveTab(item.name)}
          >
            {item.icon}
            <span>{item.name}</span>
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot"></span>
            Backend connection
            <small>Status shown on Overview</small>
          </div>
          <p>FRAUDGUARD AI · V1.0</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">
              WORKSPACE / {activeTab.toUpperCase()}
            </p>
            <h1>{activeTab}</h1>
          </div>

          <div className="profile">
            <span className="live-dot"></span>
            ML SYSTEM
            <div className="avatar">D</div>
          </div>
        </header>

        {activeTab === 'Overview' && <Overview />}

        {activeTab === 'Transactions' && <Transactions />}

        {activeTab === 'Fraud Detection' && <FraudDetection />}

        {activeTab === 'Analytics' && <Analytics />}

        <footer>
          <span>© 2026 FraudGuard AI</span>
          <span>Powered by Machine Learning · React + FastAPI</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
