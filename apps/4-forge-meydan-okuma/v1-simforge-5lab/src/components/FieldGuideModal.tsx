import React, { useState } from 'react';
import { BookOpen, Check, Copy, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { MODULES, SPLITWORKS_RULES } from '../data/catalog';
import { MachineDefinition, SimulationTelemetry } from '../types/simulation';

interface FieldGuideModalProps {
  open: boolean;
  onClose: () => void;
  machine: MachineDefinition;
  telemetry: SimulationTelemetry;
  hookText: string;
}

export const FieldGuideModal: React.FC<FieldGuideModalProps> = ({
  open,
  onClose,
  machine,
  telemetry,
  hookText,
}) => {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const breachInfo =
    telemetry.breachTime !== null && telemetry.breachBallCount !== null
      ? `Halka ${telemetry.breachTime.toFixed(1)} saniyede ${telemetry.breachBallCount.toLocaleString('tr-TR')} topta parçalandı!`
      : `Aktif simülasyon: ${machine.name} (${telemetry.ballCount.toLocaleString('tr-TR')} top)`;

  const generatedCaption = `${hookText || `${machine.name} hiç durmazsa ne olur?`} ${breachInfo}\n\n#oddlysatisfying #satisfying #physics #simulation #satisfyingvideos #fizik #simülasyon`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(generatedCaption).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[86vh] industrial-panel border border-[#303a4b] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#222936] bg-[#0e1218] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h3 className="font-display font-bold text-sm text-white">
              Saha Rehberi, Fizik Kuralları & Viral Başlık Üretici
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {/* Generated Caption Box */}
          <div className="p-3 rounded-[6px] industrial-inset border border-amber-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] uppercase font-bold text-amber-400">
                Hazır TikTok / Reels / Shorts Açıklaması
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-semibold cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-mono-num text-[11px] text-slate-200 leading-relaxed">
              {generatedCaption}
            </pre>
          </div>

          {/* Anti-premature burst & pinch engine explanation */}
          <div className="p-3 rounded-[6px] bg-emerald-950/25 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-1.5 font-display font-bold text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
              Gerçek Sıkışma-Ezme (Pinch-Compression) Motor Kuralları
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-snug">
              <li>
                <strong>Zıt Normal Zorunluluğu:</strong> Bir top tek bir hareketli kola değdiğinde ASLA patlamaz. Aynı anda en az 130° zıt iki sert yüzey (<em>Koç ↔ Koç</em>, <em>Koç ↔ Sabit Örs</em> veya <em>Koç ↔ Halka Duvarı</em>) veya aktif yığın basınç zinciri gerekir.
              </li>
              <li>
                <strong>Görünür Ezilme (Squash & Strain):</strong> Sıkışan top önce eksenel olarak düzleşip kehribar/kırmızı gerilim parlaması üretir. Çene açılırsa top patlamadan eski küresel formuna döner (<em>şanslı kaçış</em>).
              </li>
              <li>
                <strong>Güvenli Teğet Fırlatma:</strong> Bölünen kopyalar çenelerin kapanma eksenine dik (yan boşluğa) fırlatılır ve doğum koruma süresi (cooldown) sayesinde aynı karede çift ezilmez.
              </li>
              <li>
                <strong>Gerçek Dolulukta Platform Patlaması:</strong> Halka, topların toplam alanı net serbest arena alanının belirlenen eşiğine (~%72) ulaşıp dış çeper basıncını yükseltmeden çatlamaz ve erken patlamaz.
              </li>
            </ul>
          </div>

          {/* 5 Integrated Sites */}
          <div>
            <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-2">
              Entegre Edilen 5 Web Sitesi Modülü
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MODULES.map((m, i) => (
                <a
                  key={m.id}
                  href={`https://${m.domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 rounded bg-[#11161f] border border-[#242e3e] hover:border-slate-500 flex items-start justify-between gap-2 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-display font-bold text-slate-100">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: m.accent }} />
                      0{i + 1}. {m.shortName}
                      <span className="text-[9px] font-mono-num text-slate-400">{m.badge}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{m.domain}</div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </a>
              ))}
            </div>
          </div>

          {/* Splitworks Field Guide Selected Rules */}
          <div>
            <div className="text-[10px] font-mono-num uppercase text-slate-400 mb-2">
              Splitworks Saha Rehberi · Öne Çıkan Kurallar (90.9M İzlenme Analizi)
            </div>
            <div className="space-y-1.5">
              {SPLITWORKS_RULES.map((r) => (
                <div
                  key={r.code}
                  className="p-2.5 rounded bg-[#10141c] border border-[#202735] flex items-start gap-2.5"
                >
                  <div className="shrink-0">
                    <div className="text-[10px] font-mono-num font-bold text-rose-400">{r.code}</div>
                    <div className="text-[9px] font-mono-num text-slate-500">{r.grade}</div>
                  </div>
                  <p className="text-slate-300 leading-snug">{r.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
