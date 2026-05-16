import { motion } from 'framer-motion';
import { Database, Zap, CheckCircle2, ArrowDown } from 'lucide-react';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.3, delayChildren: 0.2 },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0, scale: 0.9 },
  visible: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: { type: 'spring', bounce: 0.4 },
  },
};

const DataParticle = ({ delay }: { delay: number }) => (
  <motion.div
    className="absolute left-1/2 w-2 h-2 bg-cyan-400 rounded-full shadow-[0_0_8px_3px_rgba(34,211,238,0.5)] z-20"
    initial={{ y: -20, opacity: 0, x: '-50%' }}
    animate={{
      y: [0, 180, 360],
      opacity: [0, 1, 0],
      scale: [1, 1.5, 0.5]
    }}
    transition={{
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut",
      delay: delay,
    }}
  />
);

export default function SpeedFunnelAnimation() {
  return (
    <div className="relative w-full max-w-md p-6 bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden backdrop-blur-sm">
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_2px,#000_2px)] bg-[length:100%_4px] opacity-10 pointer-events-none"></div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(16,185,129,0.1),transparent_70%)] pointer-events-none"></div>

      <motion.div
        className="relative z-10 flex flex-col items-center"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.h3 variants={itemVariants} className="text-cyan-400 font-mono text-sm mb-4 flex items-center tracking-wider">
          <Zap className="w-4 h-4 mr-2 animate-pulse" />
          MOTOR DE VENDAS AUTOMATIZADO
        </motion.h3>

        <motion.div variants={itemVariants} className="relative w-full mb-2">
          {[0, 0.4, 0.8].map((d, i) => <DataParticle key={i} delay={d} />)}
          
          <div className="w-full bg-slate-800/80 border-b-2 border-blue-500 p-4 rounded-t-lg relative overflow-hidden shadow-[0_0_15px_-5px_rgba(59,130,246,0.5)]">
            <div className="absolute inset-0 bg-blue-500/10 animate-pulse"></div>
            <div className="flex items-center justify-between relative z-10">
              <div className="flex items-center">
                <Database className="w-5 h-5 text-blue-400 mr-3" />
                <div>
                  <h4 className="text-white font-bold text-sm">1. Qualificação IA</h4>
                  <p className="text-slate-400 text-xs font-mono">Processamento Instantâneo</p>
                </div>
              </div>
              <span className="text-blue-400 font-mono text-xs bg-blue-500/20 px-2 py-1 rounded">&lt; 60s</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <ArrowDown className="w-6 h-6 text-cyan-500/50 my-1 animate-bounce" />
        </motion.div>

        <motion.div variants={itemVariants} className="relative w-[85%] mb-2">
          {[0.6, 1.0, 1.4].map((d, i) => <DataParticle key={i} delay={d} />)}

          <div className="w-full bg-slate-800/80 border-b-2 border-cyan-400 p-4 relative overflow-hidden shadow-[0_0_15px_-5px_rgba(34,211,238,0.5)]">
            <div className="absolute inset-0 bg-cyan-400/10 animate-pulse" style={{animationDelay: '0.5s'}}></div>
            <div className="flex items-center justify-between relative z-10">
              <div className="flex items-center">
                <Zap className="w-5 h-5 text-cyan-400 mr-3" />
                <div>
                  <h4 className="text-white font-bold text-sm">2. Nutrição Automática</h4>
                  <p className="text-slate-400 text-xs font-mono">Segmentação em Tempo Real</p>
                </div>
              </div>
              <span className="text-cyan-400 font-mono text-xs bg-cyan-400/20 px-2 py-1 rounded">24/7</span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <ArrowDown className="w-6 h-6 text-green-500/50 my-1 animate-bounce" style={{animationDelay: '0.2s'}} />
        </motion.div>

        <motion.div variants={itemVariants} className="w-[70%] mb-6 relative">
          {[1.2, 1.6, 2.0].map((d, i) => <DataParticle key={i} delay={d} />)}
          
          <div className="w-full bg-slate-800/80 border-b-2 border-green-500 p-4 rounded-b-lg relative overflow-hidden shadow-[0_0_15px_-5px_rgba(16,185,129,0.5)]">
            <div className="absolute inset-0 bg-green-500/10 animate-pulse" style={{animationDelay: '1s'}}></div>
            <div className="flex items-center justify-between relative z-10">
              <div className="flex items-center">
                <CheckCircle2 className="w-5 h-5 text-green-500 mr-3" />
                <div>
                  <h4 className="text-white font-bold text-sm">3. Fecho / Licitação</h4>
                  <p className="text-slate-400 text-xs font-mono">Transação Acelerada</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="w-full bg-slate-950 rounded-full h-4 relative overflow-hidden border border-slate-700"
        >
          <div className="absolute top-0 left-0 h-full w-full flex items-center justify-center text-[10px] font-mono text-green-400 z-10 mix-blend-difference">
            VELOCIDADE DO DEAL FLOW: MÁXIMA
          </div>
          <motion.div
            className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-green-500"
            initial={{ width: "0%" }}
            animate={{ width: "100%" }}
            transition={{
              duration: 2,
              ease: "easeInOut",
              repeat: Infinity,
              repeatType: "reverse"
            }}
          />
        </motion.div>
      </motion.div>
    </div>
  );
}
