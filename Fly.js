import * as THREE from 'three';
import { Brain } from './Brain.js';

export class Fly {
    constructor(scene) {
        this.scene = scene;
        this.brain = new Brain();
        
        this.group = new THREE.Group();
        this.initBody();
        this.scene.add(this.group);
        
        this.velocity = new THREE.Vector3();
        this.acceleration = new THREE.Vector3();
        this.maxSpeed = 15;
        this.liftFactor = 12.0;
        this.eatenCount = 0;
        
        this.lastEatTime = 0;
        this.targetFood = null;

        // Sound
        this.buzzSound = new Audio('fly_buzz.mp3');
        this.buzzSound.loop = true;
        this.buzzSound.volume = 0;
        this.buzzSound.play().catch(() => {});
    }

    initBody() {
        // Simple fly body
        const bodyGeo = new THREE.CapsuleGeometry(0.1, 0.2, 4, 8);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.rotation.x = Math.PI / 2;
        this.group.add(body);

        const wingGeo = new THREE.BoxGeometry(0.4, 0.01, 0.15);
        const wingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
        
        this.leftWing = new THREE.Mesh(wingGeo, wingMat);
        this.leftWing.position.set(0.2, 0.1, 0);
        this.group.add(this.leftWing);

        this.rightWing = new THREE.Mesh(wingGeo, wingMat);
        this.rightWing.position.set(-0.2, 0.1, 0);
        this.group.add(this.rightWing);

        // Eyes
        const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x880000 });
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(0.06, 0.05, 0.15);
        this.group.add(eyeL);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
        eyeR.position.set(-0.06, 0.05, 0.15);
        this.group.add(eyeR);
    }

    update(dt, environment) {
        // 1. Find nearest food
        let minDist = Infinity;
        let nearest = null;
        environment.fruits.forEach(f => {
            const d = f.position.distanceTo(this.group.position);
            if (d < minDist) {
                minDist = d;
                nearest = f;
            }
        });
        this.targetFood = nearest;

        // 2. Prepare Brain Inputs
        let relativeFood = new THREE.Vector3(0, 0, 0);
        if (nearest) {
            relativeFood.copy(nearest.position).sub(this.group.position);
        }
        
        const inputs = [
            relativeFood.x * 0.1,
            relativeFood.y * 0.1,
            relativeFood.z * 0.1,
            this.velocity.x * 0.1,
            this.velocity.y * 0.1,
            this.velocity.z * 0.1,
            this.group.position.y * 0.1,
            environment.sun.intensity
        ];

        // 3. Tick Brain
        const [lift, pitch, yaw, roll] = this.brain.tick(inputs);

        // 4. Physics
        // Gravity
        this.acceleration.set(0, -9.81, 0);

        // Apply Lift (from wings)
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.group.quaternion);
        
        const totalLift = (lift + 1.1) * this.liftFactor; // Offset lift to counter gravity
        this.acceleration.addScaledVector(up, totalLift);

        // Rotation
        this.group.rotateX(pitch * dt * 2);
        this.group.rotateY(yaw * dt * 2);
        this.group.rotateZ(roll * dt * 2);

        // Forward thrust (simplified fly mechanics)
        this.acceleration.addScaledVector(forward, 2.0);

        // Dampen velocity (air resistance)
        this.velocity.addScaledVector(this.acceleration, dt);
        this.velocity.multiplyScalar(0.98); 
        this.group.position.addScaledVector(this.velocity, dt);

        // Boundaries
        if (this.group.position.y < 0.1) {
            this.group.position.y = 0.1;
            this.velocity.y *= -0.5;
        }
        if (this.group.position.y > 50) this.group.position.y = 50;

        // Wing Animation
        const wingSpeed = 50 + (lift * 20);
        this.leftWing.rotation.z = Math.sin(Date.now() * 0.1) * 0.5;
        this.rightWing.rotation.z = -Math.sin(Date.now() * 0.1) * 0.5;

        // Eating Logic
        if (nearest && minDist < 0.8) {
            const index = environment.fruits.indexOf(nearest);
            environment.fruits.splice(index, 1);
            this.scene.remove(nearest);
            this.eatenCount++;
            environment.playSound('eat.mp3', 0.5);
            this.lastEatTime = performance.now();
        }

        // Sound Volume
        const camDist = this.group.position.distanceTo(this.scene.userData.cameraPos || this.group.position);
        this.buzzSound.volume = Math.max(0, Math.min(0.2, 1 / (1 + camDist * 0.5)));
    }

    getStatus() {
        if (this.targetFood) {
            const d = this.group.position.distanceTo(this.targetFood.position);
            if (d < 5) return "Status: Feeding...";
            return "Status: Approaching Food";
        }
        return "Status: Wandering...";
    }
}