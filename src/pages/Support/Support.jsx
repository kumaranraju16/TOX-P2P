import { useState } from "react";
import { useSelector } from "react-redux";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";
import { sendNotification } from "../../services/notificationService";

export default function Support() {
  const { user } = useSelector((state) => state.auth);
  const [openFaq, setOpenFaq] = useState(null);
  const [reporting, setReporting] = useState(false);

  const categories = [
    { icon: "security", title: "Account Security", desc: "Manage 2FA protocols, recover lost credentials, or audit your session history." },
    { icon: "sync_alt", title: "File Transmission", desc: "Optimizing transfer speeds, managing large datasets, and link expiration protocols." },
    { icon: "block", title: "System Restrictions", desc: "Understanding quota limits, geo-fencing rules, and access permissions." },
    { icon: "description", title: "Technical Docs", desc: "API integration guides, CLI terminal commands, and developer documentation." }
  ];

  const faqs = [
    { 
      q: "How do I rotate my encryption keys?", 
      a: "Encryption keys are rotation-locked by default. To force a refresh, navigate to Identity Governance and select 'RE-VALIDATE_GATE'. This will re-alias your node across the mesh." 
    },
    { 
      q: "Can I use TOX from restricted networks?", 
      a: "Yes. TOX uses a decentralized P2P handshake protocol (DHT) which bypasses standard corporate firewalls. If blocked, enable 'Quantum Stealth' in your node settings." 
    },
    { 
      q: "Emergency account lockdown procedure.", 
      a: "If you detect a credential leak, use the 'Purge Identity' protocol in your Profile. This instantly severs all active sessions and wipes your metadata from the void." 
    }
  ];

  const handleReportBreach = async () => {
    const reason = window.prompt("SECURITY_PROTOCOL: Describe the anomaly detected (Unauthorized access, data leak, node mimicry):");
    if (!reason) return;

    setReporting(true);
    setTimeout(() => {
      sendNotification(user.uid, {
        type: "BREACH",
        title: "SECURITY_BREACH_LOGGED",
        desc: `Anomaly report [${reason.substring(0, 20)}...] has been encrypted and sent to Mesh Governance.`
      });
      setReporting(false);
      alert("HANDSHAKE_SUCCESS: Support ticket initialized in the decentralized log.");
    }, 1500);
  };

  return (
    <div className="bg-black text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Support Hub" />

      <main className="lg:ml-64 pt-24 px-8 pb-20 min-h-screen max-w-6xl mx-auto">
        {/* Header Section */}
        <header className="flex flex-col md:flex-row justify-between items-start gap-8 mb-16">
          <div className="flex-1">
            <span className="font-label text-primary tracking-[0.2em] text-[0.6875rem] mb-4 block uppercase font-bold opacity-40">System Core // V2.0.4</span>
            <h1 className="font-headline text-5xl md:text-6xl font-bold tracking-tight text-on-surface mb-6">
              System Support // Help Desk
            </h1>
            <p className="text-on-surface-variant text-lg max-w-2xl font-light leading-relaxed">
              Secure infrastructure assistance. Access encrypted documentation or initiate a direct uplink with our technical security specialists.
            </p>
          </div>
          <div className="bg-surface-container-high/40 p-4 rounded-2xl border border-white/5 flex items-center gap-4 backdrop-blur-md">
             <div className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse shadow-[0_0_8px_#6bff8f]"></div>
             <div className="flex flex-col">
                <span className="text-[0.6rem] font-bold tracking-widest text-[#adaaaa] uppercase">Connectivity</span>
                <span className="text-[0.6875rem] font-black text-on-surface uppercase">System Status: Optimal</span>
             </div>
          </div>
        </header>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-24">
          {/* Official Channels */}
          <div className="lg:col-span-4 bg-surface-container-high rounded-[2rem] p-10 border border-white/10 flex flex-col justify-between min-h-[440px]">
            <div>
              <h3 className="font-headline text-xl font-bold mb-2">Official Channels</h3>
              <p className="text-on-surface-variant text-xs mb-12">Direct encrypted communication lines.</p>
              
              <span className="text-[0.6rem] font-bold tracking-widest text-[#adaaaa] uppercase block mb-2">E-Mail Uplink</span>
              <p className="text-primary font-headline text-xl font-medium mb-8">support@tox.protocol</p>
            </div>
            
            <button 
              onClick={() => window.location.href = 'mailto:support@tox.protocol?subject=TOX_MESH_SUPPORT_UPLINK&body=NODE_IDENTITY: ' + (user?.uid || 'UNKNOWN_SECTOR')}
              className="w-full bg-[#00fc9a] text-[#00643a] py-5 rounded-2xl font-headline font-bold text-sm tracking-widest uppercase flex items-center justify-center gap-3 shadow-[0_20px_40px_rgba(0,252,154,0.1)] hover:scale-[1.02] active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
              Direct Secure Message
            </button>

            <button 
              onClick={handleReportBreach}
              disabled={reporting}
              className={`w-full mt-4 py-4 border border-error/20 text-error rounded-2xl font-headline font-bold text-[0.65rem] tracking-[0.2em] uppercase hover:bg-error/10 transition-all ${reporting ? 'opacity-50 animate-pulse' : ''}`}
            >
              {reporting ? "LOGGING_BREACH..." : "REPORT_SECURITY_BREACH"}
            </button>

            <p className="text-[0.6rem] text-center mt-4 text-[#adaaaa] uppercase tracking-widest font-bold opacity-30">Standard Response Time: 12m 40s</p>
          </div>

          {/* Categories Grid */}
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {categories.map((cat) => (
              <div key={cat.title} className="bg-surface-container-high/60 rounded-[2rem] p-10 border border-white/5 hover:border-primary/20 transition-all group">
                <span className="material-symbols-outlined text-primary mb-8 text-2xl group-hover:scale-110 transition-transform">{cat.icon}</span>
                <h4 className="font-headline text-xl font-bold mb-4">{cat.title}</h4>
                <p className="text-on-surface-variant text-sm font-light leading-relaxed">{cat.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Section */}
        <section className="max-w-3xl border-t border-white/5 pt-20">
          <h2 className="font-headline text-4xl font-bold mb-4">Quick Recovery</h2>
          <p className="text-on-surface-variant text-sm mb-12 font-light">Common queries answered instantly through our decentralized knowledge base.</p>
          
          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div key={idx} className="border-b border-white/5 py-8 group cursor-pointer" onClick={() => setOpenFaq(openFaq === idx ? null : idx)}>
                <div className="flex justify-between items-center">
                  <span className={`font-headline text-lg font-medium tracking-tight transition-colors ${openFaq === idx ? "text-primary" : "text-[#ffffff] group-hover:text-primary"}`}>{faq.q}</span>
                  <span className={`material-symbols-outlined text-on-surface-variant transition-all duration-500 ${openFaq === idx ? "rotate-180 text-primary" : "group-hover:text-primary"}`}>expand_more</span>
                </div>
                {openFaq === idx && (
                  <div className="mt-6 py-6 px-8 bg-white/5 rounded-3xl border border-white/5 animate-in slide-in-top fade-in duration-500 box-border">
                    <p className="text-on-surface-variant text-sm font-light leading-relaxed italic pr-4">
                      <span className="text-primary font-black mr-2">PROTOCOL_DATA // </span>
                      {faq.a}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
