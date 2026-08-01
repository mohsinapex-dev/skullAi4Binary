// ===== SKULL AI - Matrix Rain Background =====
const Matrix = {
    canvas: null,
    ctx: null,
    drops: [],
    chars: '01░▒▓█¥€$£₿ABCDEF0123456789+*×÷=<>{}[]|/\\',
    fontSize: 14,
    columns: 0,

    init() {
        this.canvas = document.getElementById('matrix-bg');
        this.ctx = this.canvas.getContext('2d');
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.animate();
    },

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.columns = Math.floor(this.canvas.width / this.fontSize);
        this.drops = [];
        for (let i = 0; i < this.columns; i++) {
            this.drops[i] = Math.random() * -100;
        }
    },

    animate() {
        if (!this.ctx) return;

        this.ctx.fillStyle = 'rgba(10, 14, 10, 0.05)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.fillStyle = '#00ff41';
        this.ctx.font = this.fontSize + 'px "Share Tech Mono"';

        for (let i = 0; i < this.drops.length; i++) {
            const char = this.chars[Math.floor(Math.random() * this.chars.length)];
            const x = i * this.fontSize;
            const y = this.drops[i] * this.fontSize;

            if (Math.random() > 0.975) {
                this.ctx.fillStyle = '#c8ffd4';
            } else {
                this.ctx.fillStyle = '#00ff41';
            }

            this.ctx.fillText(char, x, y);

            if (y > this.canvas.height && Math.random() > 0.975) {
                this.drops[i] = 0;
            }
            this.drops[i]++;
        }

        requestAnimationFrame(() => this.animate());
    }
};
