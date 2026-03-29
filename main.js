import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Environment } from './Environment.js';
import { Fly } from './Fly.js';

class Simulation {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        document.body.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        
        this.environment = new Environment(this.scene);
        this.fly = new Fly(this.scene);
        
        this.camera.position.set(5, 5, 5);
        this.follow = true;

        this.lastTime = performance.now();
        this.setupUI();
        
        this.neuronCanvas = document.getElementById('neuron-canvas');
        this.neuronCtx = this.neuronCanvas.getContext('2d');
        this.neuronImgData = this.neuronCtx.createImageData(200, 200);

        window.addEventListener('resize', () => this.onResize());
        this.animate();
    }

    setupUI() {
        const followBtn = document.getElementById('toggle-follow');
        followBtn.addEventListener('click', () => {
            this.follow = !this.follow;
            followBtn.textContent = `Follow Fly: ${this.follow ? 'ON' : 'OFF'}`;
            followBtn.classList.toggle('active', this.follow);
            this.controls.enabled = !this.follow;
        });
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    updateNeuronViz() {
        const states = this.fly.brain.getVisualizationData();
        const data = this.neuronImgData.data;
        for (let i = 0; i < states.length; i++) {
            const val = (states[i] + 1) * 127.5; // Map -1..1 to 0..255
            const idx = i * 4;
            data[idx] = val * 0.2;     // R
            data[idx + 1] = val;       // G (Fly neurons usually visualized as green activity)
            data[idx + 2] = val * 0.5; // B
            data[idx + 3] = 255;       // A
        }
        this.neuronCtx.putImageData(this.neuronImgData, 0, 0);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        const now = performance.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.1);
        this.lastTime = now;

        this.environment.update(dt);
        this.fly.update(dt, this.environment);

        if (this.follow) {
            const relativeOffset = new THREE.Vector3(0, 1, -3);
            const cameraOffset = relativeOffset.applyQuaternion(this.fly.group.quaternion);
            const targetPos = this.fly.group.position.clone().add(cameraOffset);
            this.camera.position.lerp(targetPos, 0.1);
            this.camera.lookAt(this.fly.group.position);
        } else {
            this.controls.update();
        }

        // UI Updates
        document.getElementById('time-display').textContent = `Time: ${this.environment.getTimeString()}`;
        document.getElementById('food-count').textContent = `Food Eaten: ${this.fly.eatenCount}`;
        document.getElementById('status').textContent = this.fly.getStatus();
        
        this.updateNeuronViz();
        
        // Pass camera pos to fly for sound attenuation
        this.scene.userData.cameraPos = this.camera.position;

        this.renderer.render(this.scene, this.camera);
    }
}

new Simulation();