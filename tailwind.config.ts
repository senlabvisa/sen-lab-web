import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Palette principale historique (Design_System.md) — conservée pour pages legacy
        science: {
          DEFAULT: '#1E40AF',
          50: '#EEF4FF',
          100: '#DBE7FE',
          200: '#BFD3FD',
          300: '#93B4FA',
          400: '#608BF5',
          500: '#3B66EE',
          600: '#2549DB',
          700: '#1E40AF',
          800: '#1E3A8A',
          900: '#1B306E',
        },
        action: {
          DEFAULT: '#059669',
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#10B981',
          700: '#059669',
        },
        alert: {
          DEFAULT: '#F59E0B',
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#F59E0B',
          700: '#B45309',
        },
        danger: {
          DEFAULT: '#DC2626',
          50: '#FEF2F2',
          100: '#FEE2E2',
        },
        // Couleurs matières : Maths = ocre (jaune du drapeau, version lisible),
        // Physique-Chimie = bleu océan, SVT = vert baobab.
        maths: '#B07D00',
        physique: '#1F6FB2',
        svt: '#00853F',
        surface: '#F4F6FB',
        ink: '#0F172A',

        // === Palette LAB — couleurs du drapeau sénégalais ===
        // Dosage : sable 70 % · vert 20 % · jaune 8 % · rouge 2 %.
        // `lab` reste le nom du primaire (déjà utilisé partout) : vert baobab.
        lab: {
          50: '#EAF6EF',
          100: '#CDEBD9',
          200: '#9FD8B6',
          300: '#66BF8C',
          400: '#2FA463',
          500: '#00853F', // vert du drapeau
          600: '#006F35',
          700: '#005A2B',
          800: '#004622',
          900: '#0B2E1B',
          DEFAULT: '#00853F',
        },
        // Jaune soleil : surlignage, XP, élément actif. Jamais en texte sur fond clair
        // (utiliser 700+ pour du texte).
        soleil: {
          50: '#FFFDE8',
          100: '#FFF9C2',
          200: '#FFF38A',
          300: '#FDEF42', // jaune du drapeau
          400: '#F5DC1F',
          500: '#E0B800',
          600: '#B89400',
          700: '#8A6A00',
          800: '#5C4600',
          900: '#3D2E00',
          DEFAULT: '#FDEF42',
        },
        // Rouge hibiscus : erreurs, danger, conséquences (fusible fondu). Rare.
        hibiscus: {
          50: '#FDECEC',
          100: '#FAD2D3',
          200: '#F7B9BB',
          300: '#EF8589',
          400: '#E84C52',
          500: '#E31B23', // rouge du drapeau
          600: '#C4141B',
          700: '#B3141B',
          800: '#7F0E13',
          900: '#5C0A0E',
          DEFAULT: '#E31B23',
        },
        // Sable : fonds, paillasse, bordures chaudes.
        sable: {
          50: '#FDFBF7',
          100: '#FAF7F0',
          200: '#F2ECDF',
          300: '#E8E1D3',
          400: '#D5CBB6',
          500: '#B3A88F',
          600: '#8C8474',
          700: '#5E5848',
          800: '#3A3529',
          900: '#1C1A16',
          DEFAULT: '#FAF7F0',
        },
        // Sidebar / cards sombres
        night: {
          50: '#F4F4F5',
          100: '#E4E4E7',
          200: '#D4D4D8',
          300: '#A1A1AA',
          400: '#71717A',
          500: '#52525B',
          600: '#3F3F46',
          700: '#27272A',
          800: '#18181B',
          900: '#0F0F11',
          DEFAULT: '#0F0F11',
        },
        // Accents bookings/calendar (skillzone palette douce)
        peach: '#FED7AA',
        peachInk: '#9A3412',
        lilac: '#DDD6FE',
        lilacInk: '#5B21B6',
        sky: '#BFDBFE',
        skyInk: '#1E40AF',
        mint: '#BBF7D0',
        mintInk: '#166534',
        rose: '#FECACA',
        roseInk: '#9F1239',

        // Stars / rating
        gold: '#F59E0B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      boxShadow: {
        soft: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 8px 24px -8px rgba(15, 23, 42, 0.08)',
        glow: '0 8px 32px -8px rgba(30, 64, 175, 0.35)',
        // Lab tokens
        'lab-card': '0 1px 2px rgba(28, 26, 22, 0.04), 0 4px 16px -4px rgba(0, 133, 63, 0.10)',
        'lab-glow': '0 10px 40px -10px rgba(0, 133, 63, 0.45)',
        'lab-soft': '0 1px 2px rgba(15, 15, 17, 0.05)',
      },
      backgroundImage: {
        'hero-blue': 'linear-gradient(135deg, #EEF4FF 0%, #DBE7FE 60%, #BFD3FD 100%)',
        'hero-emerald': 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 60%, #A7F3D0 100%)',
        'hero-violet': 'linear-gradient(135deg, #FFFDE8 0%, #FFF9C2 60%, #FFF38A 100%)',
        'hero-soleil': 'linear-gradient(135deg, #FFFDE8 0%, #FFF9C2 60%, #FFF38A 100%)',
        'hero-amber': 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 60%, #FDE68A 100%)',
        'science-gradient': 'linear-gradient(135deg, #1E40AF 0%, #3B66EE 100%)',
        // Lab gradients (skillzone-like)
        'lab-gradient': 'linear-gradient(135deg, #00853F 0%, #2FA463 100%)',
        'lab-mesh': 'radial-gradient(at 20% 20%, #CDEBD9 0%, transparent 40%), radial-gradient(at 80% 0%, #FFF9C2 0%, transparent 40%), radial-gradient(at 80% 80%, #EAF6EF 0%, transparent 50%)',
        'lab-page': 'linear-gradient(180deg, #FAF7F0 0%, #F5F0E4 100%)',
        // Bande tricolore (vert · jaune · rouge) : signature discrète de la marque.
        drapeau: 'linear-gradient(90deg, #00853F 0 33.34%, #FDEF42 33.34% 66.67%, #E31B23 66.67% 100%)',
        // Papier quadrillé de l'établi.
        paillasse: 'linear-gradient(#EDE6D6 1px, transparent 1px), linear-gradient(90deg, #EDE6D6 1px, transparent 1px)',
      },
      animation: {
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2s ease-out infinite',
        'float': 'float 6s ease-in-out infinite',
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'flip': 'flip 0.6s ease-in-out',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.15)', opacity: '0.85' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.6)', opacity: '0.7' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { transform: 'translateY(8px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        slideInRight: {
          from: { transform: 'translateX(12px)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' },
        },
        flip: {
          '0%': { transform: 'rotateX(0deg)' },
          '50%': { transform: 'rotateX(-90deg)' },
          '100%': { transform: 'rotateX(0deg)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
