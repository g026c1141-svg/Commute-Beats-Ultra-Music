import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  query 
} from 'firebase/firestore';
import { 
  Heart, 
  Home, 
  Music, 
  Compass, 
  Sparkles, 
  Moon, 
  Sun,
  Zap,
  Trash2,
  ExternalLink,
  Play,
  ArrowRight,
  ArrowLeft
} from 'lucide-react';

// --- Firebase Configuration ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'commute-beats-ultra';

// --- Constants ---
const COMMUTE_DURATION_MS = 45 * 60 * 1000;

const MOODS = [
  { id: 'love', label: '恋 💖', color: '#fd79a8', playlist: 'キュン死確定', featuredSong: '愛', spotifyId: '4lTzYizVzPwxdPK05kikOs', desc: '胸キュンが止まらない、甘酸っぱいラブソング集。' },
  { id: 'heartbreak', label: '失恋 💔', color: '#6c5ce7', playlist: '病みタイム中', featuredSong: '失恋', spotifyId: '5fpp3b9QSTFYHb7QtnNL79', desc: '泣きたい時は、とことん音楽に浸って。' },
  { id: 'sleepy', label: '眠い 😴', color: '#00cec9', playlist: 'チルい朝', featuredSong: '微睡タイム', spotifyId: '2Wg5eV9RkyP2ajjaZdEUN0', desc: 'ウトウトした朝にぴったりの、ゆったりしたリズム。' },
  { id: 'hyped', label: 'アゲ 🚀', color: '#fab1a0', playlist: '爆上げビーツ', featuredSong: 'ワクワク', spotifyId: '2NXf4BMbc6LZ4iTAzp6AjE', desc: '学校前のテンションをMAXまで引き上げる最強プレイリスト。' },
];

const FORTUNES = [
  { title: "大吉 (Daikichi)", message: "今日は最高の通学日！偶然座れるかも。", color: "#ff4757", icon: "🌟" },
  { title: "中吉 (Chukichi)", message: "新しい音楽に出会える予感. プレイリストをチェック！", color: "#ffa502", icon: "✨" },
  { title: "小吉 (Shokichi)", message: "忘れ物に注意。BCGがあれば大丈夫。", color: "#2ed573", icon: "🍃" },
  { title: "吉 (Kichi)", message: "穏やかな一日。窓の外を眺めてみて。", color: "#1e90ff", icon: "☀" },
];

const NavItem = ({ id, icon: Icon, label, currentView, setView }) => (
  <button 
    onClick={() => setView(id)} 
    className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-300 ${
      currentView === id 
        ? 'bg-[#ff74a4] text-white font-bold shadow-lg shadow-[#ff74a4]/20' 
        : 'text-current/50 hover:bg-current/5 hover:text-current'
    }`}
  >
    <Icon size={20} />{label}
  </button>
);

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [user, setUser] = useState(null);
  const [view, setView] = useState('home');
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [commuteStart, setCommuteStart] = useState(null);
  const [progress, setProgress] = useState(0);
  const [currentMood, setCurrentMood] = useState(MOODS[2]); 
  const [isMoodModalOpen, setIsMoodModalOpen] = useState(false);
  const [isFortuneModalOpen, setIsFortuneModalOpen] = useState(false);
  const [fortuneResult, setFortuneResult] = useState(null);
  const [isFortuneLoading, setIsFortuneLoading] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const canvasRef = useRef(null);

  // Auth
  useEffect(() => {
    const initAuth = async (retries = 0) => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        if (retries < 5) {
          const delay = Math.pow(2, retries) * 1000;
          setTimeout(() => initAuth(retries + 1), delay);
        }
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // Sync state
  useEffect(() => {
    if (!user) return;
    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'state');
    getDoc(userDocRef).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.commuteStart) setCommuteStart(data.commuteStart);
        if (data.currentMoodId) {
          const mood = MOODS.find(m => m.id === data.currentMoodId);
          if (mood) setCurrentMood(mood);
        }
      }
    });

    const favsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'favorites');
    const unsubscribeFavs = onSnapshot(favsRef, (snapshot) => {
      const favList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setFavorites(favList);
    }, (error) => console.error("Favorites listener error:", error));
    
    return () => unsubscribeFavs();
  }, [user]);

  // Commute Timer
  useEffect(() => {
    let interval;
    if (commuteStart) {
      interval = setInterval(() => {
        const diff = Date.now() - commuteStart;
        setProgress(Math.min((diff / COMMUTE_DURATION_MS) * 100, 100));
        if ((diff / COMMUTE_DURATION_MS) * 100 >= 100) setCommuteStart(null);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [commuteStart]);

  // Background Animation
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let w, h, animationFrame;
    const resize = () => { 
      w = canvas.width = window.innerWidth; 
      h = canvas.height = window.innerHeight; 
    };
    window.addEventListener('resize', resize);
    resize();

    const stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * 2000,
      y: Math.random() * 800,
      size: Math.random() * 2
    }));

    // Generate cloud data for realistic rendering
    const clouds = Array.from({ length: 8 }, () => ({
      x: Math.random() * 2000,
      y: 50 + Math.random() * 200,
      speed: 0.2 + Math.random() * 0.3,
      scale: 0.5 + Math.random() * 1,
      circles: Array.from({ length: 5 }, () => ({
        dx: Math.random() * 80 - 40,
        dy: Math.random() * 30 - 15,
        r: 30 + Math.random() * 30
      }))
    }));

    const buildings = Array.from({ length: 50 }, (_, i) => {
      // Day mode color palettes (Beige, Brown, Sandy, Terracotta)
      const palettes = ['#d1ccc0', '#f7f1e3', '#ffda79', '#ccae62', '#aaa69d', '#84817a'];
      return {
        x: i * 120 + Math.random() * 50,
        width: 70 + Math.random() * 100,
        height: 120 + Math.random() * 380,
        speed: 0.7 + Math.random() * 1.2,
        dayColor: palettes[Math.floor(Math.random() * palettes.length)],
        lights: Array.from({ length: 25 }, () => ({ rx: Math.random(), ry: Math.random(), on: Math.random() > 0.4 }))
      };
    });

    let trainX = -1000;
    let skyTick = 0;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      skyTick += 0.02;
      
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (isDarkMode) {
        sky.addColorStop(0, '#020212'); sky.addColorStop(1, '#0c0c2a');
      } else {
        sky.addColorStop(0, '#a2d9ff'); sky.addColorStop(1, '#e1f5fe');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      if (isDarkMode) {
        // Star rendering
        ctx.fillStyle = "white";
        stars.forEach(s => {
          const opacity = 0.2 + Math.abs(Math.sin(Date.now() * 0.001 + s.x)) * 0.8;
          ctx.globalAlpha = opacity;
          ctx.beginPath();
          ctx.arc(s.x % w, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      } else {
        // Realistic Cloud rendering
        clouds.forEach(cloud => {
          cloud.x += cloud.speed;
          if (cloud.x > w + 200) cloud.x = -200;
          
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.beginPath();
          cloud.circles.forEach(c => {
            ctx.moveTo(cloud.x + c.dx * cloud.scale, cloud.y + c.dy * cloud.scale);
            ctx.arc(cloud.x + c.dx * cloud.scale, cloud.y + c.dy * cloud.scale, c.r * cloud.scale, 0, Math.PI * 2);
          });
          ctx.fill();

          // Cloud shadow/depth
          ctx.fillStyle = "rgba(200, 220, 255, 0.3)";
          ctx.beginPath();
          cloud.circles.forEach(c => {
            ctx.moveTo(cloud.x + c.dx * cloud.scale, cloud.y + (c.dy + 10) * cloud.scale);
            ctx.arc(cloud.x + c.dx * cloud.scale, cloud.y + (c.dy + 10) * cloud.scale, (c.r * 0.9) * cloud.scale, 0, Math.PI * 2);
          });
          ctx.fill();
        });
      }

      const stX = w * 0.8;
      const stY = h - 80;
      const stH = h * 0.85;

      // Tower structure
      ctx.strokeStyle = isDarkMode ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.08)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(stX - 40, stY);
      ctx.lineTo(stX, stY - stH);
      ctx.lineTo(stX + 40, stY);
      ctx.stroke();

      const lightColor = isDarkMode ? `hsla(${(skyTick * 20) % 360}, 70%, 70%, 0.8)` : "rgba(255,255,255,0.9)";
      ctx.fillStyle = lightColor;
      ctx.shadowBlur = isDarkMode ? 15 : 0;
      ctx.shadowColor = lightColor;
      
      ctx.fillRect(stX - 20, stY - stH * 0.65, 40, 10);
      ctx.fillRect(stX - 12, stY - stH * 0.85, 24, 6);
      
      for(let i=0; i<15; i++) {
        const py = stY - (stH * (i/15));
        if (Math.sin(skyTick + i) > 0) {
          ctx.beginPath(); ctx.arc(stX, py, 2, 0, Math.PI*2); ctx.fill();
        }
      }
      ctx.shadowBlur = 0;

      // Building rendering with new color logic
      buildings.forEach(b => {
        b.x -= b.speed;
        if (b.x + b.width < -200) b.x = w + 100;
        
        ctx.fillStyle = isDarkMode ? "#020208" : b.dayColor; 
        ctx.fillRect(b.x, h - b.height - 80, b.width, b.height);
        
        // Add a subtle side shading for 3D feel in day mode
        if (!isDarkMode) {
          ctx.fillStyle = "rgba(0,0,0,0.05)";
          ctx.fillRect(b.x + b.width * 0.8, h - b.height - 80, b.width * 0.2, b.height);
        }

        ctx.fillStyle = isDarkMode ? "#f1c40f" : "#ffffff";
        b.lights.forEach(l => {
          if (l.on || !isDarkMode) {
             const flicker = isDarkMode ? (Math.random() > 0.05 ? 1 : 0.2) : 1;
             ctx.globalAlpha = flicker;
             ctx.fillRect(b.x + (b.width * 0.1) + (b.width * 0.8 * l.rx), h - (b.height * 0.1) - (b.height * 0.8 * l.ry) - 80, 4, 6);
             ctx.globalAlpha = 1;
          }
        });
      });

      ctx.fillStyle = isDarkMode ? "#000000" : "#95a5a6";
      ctx.fillRect(0, h - 80, w, 80);
      ctx.fillStyle = isDarkMode ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.2)";
      ctx.fillRect(0, h - 55, w, 2);
      ctx.fillRect(0, h - 45, w, 2);

      trainX += 14;
      if (trainX > w + 1000) trainX = -1200;
      const tw = 800;
      ctx.fillStyle = isDarkMode ? "#1e272e" : "#f1f2f6";
      ctx.fillRect(trainX, h - 65, tw, 35);
      ctx.fillStyle = isDarkMode ? "rgba(116, 185, 255, 0.4)" : "rgba(116, 185, 255, 0.2)";
      for(let i=0; i<12; i++) {
        ctx.fillRect(trainX + 30 + (i*65), h - 58, 40, 18);
      }
      ctx.fillStyle = "#fff200";
      ctx.shadowBlur = 20;
      ctx.shadowColor = "#fff200";
      ctx.fillRect(trainX + tw - 5, h - 55, 10, 15);
      ctx.shadowBlur = 0;

      animationFrame = requestAnimationFrame(draw);
    };
    animationFrame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(animationFrame); window.removeEventListener('resize', resize); };
  }, [isDarkMode]);

  const handleStartCommute = async (mood) => {
    if (!user) return;
    const start = Date.now();
    setCommuteStart(start);
    setCurrentMood(mood);
    setIsMoodModalOpen(false);
    await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'state'), { 
      commuteStart: start, 
      currentMoodId: mood.id 
    });
  };

  const handleStopCommute = async () => {
    if (!user) return;
    setCommuteStart(null);
    await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'state'), { 
      commuteStart: null, 
      currentMoodId: currentMood.id 
    });
  };

  const toggleLike = async (mood) => {
    if (!user) return;
    const isLiked = favorites.some(f => f.spotifyId === mood.spotifyId);
    if (isLiked) {
      const favDoc = favorites.find(f => f.spotifyId === mood.spotifyId);
      await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'favorites', favDoc.id));
    } else {
      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'favorites'), {
        spotifyId: mood.spotifyId,
        songName: mood.featuredSong,
        label: mood.label,
        color: mood.color,
        timestamp: Date.now()
      });
    }
  };

  const drawFortune = () => {
    setIsFortuneLoading(true);
    setFortuneResult(null);
    setTimeout(() => {
      setFortuneResult(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]);
      setIsFortuneLoading(false);
    }, 1500);
  };

  const BackButton = () => (
    <button 
      onClick={() => setView('home')} 
      className={`group flex items-center gap-3 px-6 py-3 rounded-2xl font-black text-sm uppercase tracking-widest transition-all mb-8 ${
        isDarkMode ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10'
      }`}
    >
      <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" /> 戻る
    </button>
  );

  return (
    <div className={`flex h-screen w-screen overflow-hidden transition-colors duration-1000 ${isDarkMode ? 'bg-[#070712] text-white' : 'bg-[#f8fafd] text-[#2d3436]'}`}>
      <canvas ref={canvasRef} className="fixed inset-0 z-0 pointer-events-none" />

      {/* Welcome Screen Overlay */}
      {showWelcome && (
        <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-black/40 backdrop-blur-3xl transition-all duration-1000 animate-in fade-in">
          <div className="flex flex-col items-center max-w-lg w-full px-10 text-center">
             <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-[#ff74a4] to-[#9d50bb] flex items-center justify-center shadow-2xl mb-12 animate-pulse">
                <Music size={48} className="text-white" />
             </div>
             <h1 className="text-7xl font-black italic tracking-tighter text-white mb-6">Commute Beats</h1>
             <p className="text-xl text-white/60 font-bold mb-14 leading-relaxed">
               毎日の通学路を、<br/>
               音楽で彩る特別なステージに。
             </p>
             <button 
               onClick={() => setShowWelcome(false)}
               className="group flex items-center gap-4 px-12 py-6 bg-white text-black rounded-[2.5rem] font-black text-xl hover:scale-105 transition-all shadow-2xl"
             >
               Start Journey <ArrowRight className="group-hover:translate-x-2 transition-transform" />
             </button>
             <div className="mt-20 flex gap-4 text-white/20 text-xs font-black uppercase tracking-[0.3em]">
               <span>Tokyo</span> • <span>Music</span> • <span>Mood</span>
             </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside className={`w-[280px] flex flex-col z-50 backdrop-blur-3xl border-r transition-all duration-700 ${isDarkMode ? 'bg-black/40 border-white/10' : 'bg-white/70 border-black/5'}`}>
        <div className="p-10 flex items-center gap-4 text-2xl font-black italic">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ff74a4] to-[#9d50bb] flex items-center justify-center shadow-xl rotate-3">
            <Music size={22} className="text-white" />
          </div>
          Commute Beats
        </div>
        
        <nav className="flex-1 px-4 space-y-2">
          <NavItem id="home" icon={Home} label="ホーム" currentView={view} setView={setView} />
          <NavItem id="favorites" icon={Heart} label="お気に入り" currentView={view} setView={setView} />
          <NavItem id="recommended" icon={Compass} label="おすすめ" currentView={view} setView={setView} />
          
          <div className="pt-6 pb-2 px-5 text-[10px] uppercase tracking-widest font-bold opacity-30">Tools</div>
          <button onClick={() => setIsMoodModalOpen(true)} className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl text-current/50 hover:bg-current/5 transition-all">
            <Sparkles size={20} />ムード診断
          </button>
          <button onClick={() => setIsFortuneModalOpen(true)} className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl text-current/50 hover:bg-current/5 transition-all">
            <Zap size={20} />ラッキー占い
          </button>

          {/* --- Day/Night Mode Toggle (Positioned under Fortune) --- */}
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)} 
            className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-300 ${
              isDarkMode 
                ? 'text-white/50 hover:bg-white/5 hover:text-white' 
                : 'text-black/50 hover:bg-black/5 hover:text-black'
            }`}
          >
            {isDarkMode ? (
              <Sun size={20} className="text-yellow-400" />
            ) : (
              <Moon size={20} className="text-indigo-600" />
            )}
            <span className="font-bold">{isDarkMode ? 'デイモード' : 'ナイトモード'}</span>
          </button>
        </nav>

        <div className="p-8">
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative z-10 flex flex-col px-12 overflow-y-auto">
        <header className="h-24 flex items-center justify-end gap-6 shrink-0">
          <div className="w-12 h-12 rounded-2xl border border-current/10 overflow-hidden shadow-lg bg-gray-100">
            <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.uid || 'guest'}`} alt="avatar" />
          </div>
        </header>

        <div className="pb-40 mt-6">
          {view === 'home' && (
            <div className="flex flex-col gap-16">
              <div className="max-w-3xl">
                <p className="text-[#ff74a4] font-black uppercase tracking-[0.3em] text-sm mb-4">Ultimate Commute</p>
                <h1 className="text-8xl font-black leading-[1] mb-10 tracking-tighter">
                  通学路を、<br/>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#ff74a4] to-[#9d50bb]">最高のステージ</span>に。
                </h1>
              </div>

              <section>
                <h2 className="text-3xl font-black mb-8">今のプレイリスト: <span className="text-[#ff74a4]"># {currentMood.featuredSong}</span></h2>
                <div className={`p-1 rounded-[3rem] overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-white shadow-xl'}`}>
                  <iframe 
                    key={currentMood.spotifyId}
                    style={{ borderRadius: "2.8rem" }} 
                    src={`https://open.spotify.com/embed/playlist/${currentMood.spotifyId}?utm_source=generator&theme=${isDarkMode ? '0' : '1'}`} 
                    width="100%" 
                    height="380" 
                    frameBorder="0" 
                    allowFullScreen="" 
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
                    loading="lazy"
                  />
                </div>
              </section>

              <section>
                <h2 className="text-3xl font-black mb-8">ムードから選ぶ</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {MOODS.map(m => (
                    <div key={m.id} onClick={() => setCurrentMood(m)} className={`group relative h-48 rounded-[3rem] overflow-hidden cursor-pointer transition-all duration-500 hover:scale-105 ${currentMood.id === m.id ? 'ring-4 ring-[#ff74a4]' : ''} ${isDarkMode ? 'bg-white/5 shadow-2xl' : 'bg-white shadow-xl'}`}>
                      <div className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity" style={{ backgroundColor: m.color }} />
                      <div className="absolute bottom-8 left-8">
                        <div className="text-4xl mb-1">{m.label.split(' ')[1]}</div>
                        <div className="font-black text-xl leading-none">{m.featuredSong}</div>
                        <div className="text-[10px] opacity-40 uppercase tracking-widest mt-2">{m.label.split(' ')[0]}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {view === 'recommended' && (
             <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
               <BackButton />
               <div className="max-w-2xl mb-12">
                 <h2 className="text-5xl font-black tracking-tighter mb-4">おすすめ</h2>
                 <p className="text-lg opacity-60 leading-relaxed font-bold">
                   今のトレンドとあなたの好みに合わせて、Spotifyから厳選した通学専用プレイリストをピックアップしました。
                 </p>
               </div>
               
               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 {MOODS.map((mood) => (
                   <div 
                    key={mood.id} 
                    className={`group relative p-8 rounded-[3.5rem] border transition-all duration-500 hover:translate-y-[-8px] ${
                      isDarkMode ? 'bg-white/5 border-white/10 hover:bg-white/[0.08]' : 'bg-white border-black/5 shadow-xl hover:shadow-2xl'
                    }`}
                   >
                     <div className="absolute top-8 right-8">
                       <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${isDarkMode ? 'bg-white/10' : 'bg-black/5'}`}>
                         Featured
                       </span>
                     </div>
                     
                     <div className="text-6xl mb-6">{mood.label.split(' ')[1]}</div>
                     <h3 className="text-3xl font-black mb-3">{mood.playlist}</h3>
                     <p className="opacity-50 mb-8 font-bold leading-relaxed">{mood.desc}</p>
                     
                     <div className="flex items-center gap-4">
                       <button 
                         onClick={() => setCurrentMood(mood)}
                         className="flex items-center gap-3 px-8 py-4 bg-[#ff74a4] text-white rounded-2xl font-black text-sm uppercase tracking-widest transition-all hover:scale-105 shadow-lg shadow-[#ff74a4]/20"
                       >
                         <Play size={18} fill="white" /> Listen Now
                       </button>
                       <a 
                         href={`https://open.spotify.com/playlist/${mood.spotifyId}`} 
                         target="_blank" 
                         rel="noreferrer"
                         className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'border-white/10 hover:bg-white/5' : 'border-black/10 hover:bg-black/5'}`}
                       >
                         <ExternalLink size={20} />
                       </a>
                     </div>
                   </div>
                 ))}
               </div>
             </div>
          )}

          {view === 'favorites' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
              <BackButton />
              <h2 className="text-5xl font-black tracking-tighter mb-8">お気に入り</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {favorites.map((fav) => (
                  <div key={fav.id} className={`p-8 rounded-[3rem] border transition-all ${isDarkMode ? 'bg-white/5 border-white/10' : 'bg-white border-black/5 shadow-xl'}`}>
                    <h3 className="text-2xl font-black mb-1">{fav.songName}</h3>
                    <p className="text-sm opacity-50 mb-6 uppercase tracking-widest">{fav.label}</p>
                    <button onClick={() => deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'favorites', fav.id))} className="p-4 rounded-2xl bg-red-400/10 text-red-400 hover:bg-red-400"><Trash2 size={20} /></button>
                  </div>
                ))}
                {favorites.length === 0 && <p className="opacity-40 font-bold">まだお気に入りがありません。</p>}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Global Player Bar */}
      <footer className={`fixed bottom-0 left-0 w-full h-[120px] border-t z-[100] backdrop-blur-3xl flex items-center px-12 transition-all ${isDarkMode ? 'bg-black/80 border-white/10' : 'bg-white/80 border-black/5'}`}>
        <div className="w-full max-w-6xl mx-auto flex items-center gap-8">
           <div className="flex items-center gap-4 shrink-0 min-w-[200px]">
              <button onClick={() => toggleLike(currentMood)} className={`p-4 rounded-2xl transition-all ${favorites.some(f => f.spotifyId === currentMood.spotifyId) ? 'bg-[#ff74a4] text-white shadow-lg' : 'bg-current/5'}`}>
                <Heart size={24} fill={favorites.some(f => f.spotifyId === currentMood.spotifyId) ? "white" : "none"} />
              </button>
              <div>
                <div className="text-xs opacity-40 font-bold uppercase tracking-widest mb-1">Now Playing</div>
                <div className="text-lg font-black truncate max-w-[120px]">{currentMood.featuredSong}</div>
              </div>
           </div>
           <div className="flex-1 h-[80px]">
             <iframe 
                key={`footer-${currentMood.spotifyId}-${isDarkMode}`}
                style={{ borderRadius: "12px" }} 
                src={`https://open.spotify.com/embed/playlist/${currentMood.spotifyId}?utm_source=generator&theme=${isDarkMode ? '0' : '1'}`} 
                width="100%" 
                height="80" 
                frameBorder="0" 
                allowFullScreen="" 
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
              />
           </div>
           <div className="flex flex-col items-end gap-2 shrink-0">
              <button onClick={() => commuteStart ? handleStopCommute() : handleStartCommute(currentMood)} className={`px-6 py-3 rounded-2xl font-black text-sm transition-all ${commuteStart ? 'bg-red-500 text-white shadow-lg' : 'bg-[#ff74a4] text-white'}`}>
                {commuteStart ? '終了' : '通学開始'}
              </button>
              <div className="w-48 h-1.5 bg-current/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#9d50bb] to-[#ff74a4] transition-all duration-1000" style={{ width: `${progress}%` }} />
              </div>
           </div>
        </div>
      </footer>

      {/* Modals */}
      {isMoodModalOpen && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-6 bg-black/70 backdrop-blur-2xl" onClick={() => setIsMoodModalOpen(false)}>
          <div className={`relative w-full max-w-xl p-14 rounded-[4rem] border shadow-2xl ${isDarkMode ? 'bg-[#121225] border-white/10' : 'bg-white'}`} onClick={e => e.stopPropagation()}>
            <button onClick={() => setIsMoodModalOpen(false)} className="absolute top-8 left-8 flex items-center gap-2 text-xs font-black opacity-40 hover:opacity-100 uppercase tracking-widest">
               <ArrowLeft size={14} /> 戻る
            </button>
            <h2 className="text-4xl font-black text-center mb-12 tracking-tighter">今のムードは？</h2>
            <div className="grid grid-cols-2 gap-6">
              {MOODS.map((m) => (
                <button key={m.id} onClick={() => handleStartCommute(m)} style={{ backgroundColor: m.color }} className="h-40 p-8 rounded-[3rem] text-white flex flex-col items-center justify-center shadow-xl hover:scale-105 transition-all">
                  <div className="text-5xl mb-4">{m.label.split(' ')[1]}</div>
                  <div className="font-black text-2xl tracking-tighter">{m.featuredSong}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {isFortuneModalOpen && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-6 bg-black/80 backdrop-blur-2xl" onClick={() => setIsFortuneModalOpen(false)}>
          <div className={`relative w-full max-w-md p-14 rounded-[4rem] border shadow-2xl ${isDarkMode ? 'bg-[#0f0f1a] border-white/10' : 'bg-white'}`} onClick={e => e.stopPropagation()}>
            <button onClick={() => setIsFortuneModalOpen(false)} className="absolute top-8 left-8 flex items-center gap-2 text-xs font-black opacity-40 hover:opacity-100 uppercase tracking-widest">
               <ArrowLeft size={14} /> 戻る
            </button>
            <div className="text-center">
              <h2 className="text-3xl font-black mb-8">今日の通学占い</h2>
              {!fortuneResult ? (
                <button onClick={drawFortune} className="w-48 h-64 rounded-[2.5rem] border-4 border-dashed border-current/10 flex items-center justify-center mx-auto">
                  {isFortuneLoading ? <div className="w-12 h-12 border-4 border-[#ff74a4] border-t-transparent rounded-full animate-spin" /> : <Zap size={48} className="text-[#ff74a4]" />}
                </button>
              ) : (
                <div className="animate-in zoom-in duration-500">
                  <div className="p-10 rounded-[3rem] mb-8 text-white shadow-xl" style={{ backgroundColor: fortuneResult.color }}>
                    <div className="text-7xl mb-6">{fortuneResult.icon}</div>
                    <div className="text-4xl font-black mb-4">{fortuneResult.title}</div>
                    <p className="font-bold">{fortuneResult.message}</p>
                  </div>
                  <button onClick={() => setFortuneResult(null)} className="text-sm font-black opacity-50 underline">もう一度</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
