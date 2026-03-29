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
        const bodyGeo = new THREE.CapsuleGeometry(0.12, 0.25, 4, 8);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.2, metalness: 0.5 });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.rotation.x = Math.PI / 2;
        this.group.add(body);

        const wingGeo = new THREE.BoxGeometry(0.45, 0.01, 0.2);
        const wingMat = new THREE.MeshStandardMaterial({ 
            color: 0xffffff, 
            transparent: true, 
            opacity: 0.3,
            side: THREE.DoubleSide 
        });
        
        this.leftWing = new THREE.Mesh(wingGeo, wingMat);
        this.leftWing.position.set(0.2, 0.1, 0);
        this.group.add(this.leftWing);

        this.rightWing = new THREE.Mesh(wingGeo, wingMat);
        this.rightWing.position.set(-0.2, 0.1, 0);
        this.group.add(this.rightWing);

        const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xcc0000, roughness: 0.1 });
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(0.07, 0.05, 0.15);
        this.group.add(eyeL);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
        eyeR.position.set(-0.07, 0.05, 0.15);
        this.group.add(eyeR);
    }

    update(dt, environment) {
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

        let relativeFood = new THREE.Vector3(0, 0, 0);
        if (nearest) {
            relativeFood.copy(nearest.position).sub(this.group.position);
        }
        
        // Brain Inputs: Food Vector, Velocity, Altitude, Light Level
        const inputs = [
            relativeFood.x * 0.05,
            relativeFood.y * 0.05,
            relativeFood.z * 0.05,
            this.velocity.x * 0.1,
            this.velocity.y * 0.1,
            this.velocity.z * 0.1,
            this.group.position.y * 0.05,
            environment.sun.intensity
        ];

        const [lift, pitch, yaw, roll] = this.brain.tick(inputs);

        // Physics
        this.acceleration.set(0, -9.81, 0);

        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.group.quaternion);
        
        const totalLift = (lift + 1.2) * this.liftFactor; 
        this.acceleration.addScaledVector(up, totalLift);

        this.group.rotateX(pitch * dt * 3);
        this.group.rotateY(yaw * dt * 3);
        this.group.rotateZ(roll * dt * 3);

        this.acceleration.addScaledVector(forward, 4.0);

        this.velocity.addScaledVector(this.acceleration, dt);
        this.velocity.multiplyScalar(0.97); 
        this.group.position.addScaledVector(this.velocity, dt);

        // Floor and Ceiling
        if (this.group.position.y < 0.1) {
            this.group.position.y = 0.1;
            this.velocity.y *= -0.2;
        }
        if (this.group.position.y > 60) {
            this.group.position.y = 60;
            this.velocity.y = 0;
        }

        // Animated Wings
        const wingFreq = 60 + (lift * 20);
        this.leftWing.rotation.z = Math.sin(Date.now() * 0.15) * 0.6;
        this.rightWing.rotation.z = -Math.sin(Date.now() * 0.15) * 0.6;

        // Eating & Reinforcement Logic
        if (nearest && minDist < 0.8) {
            const index = environment.fruits.indexOf(nearest);
            environment.fruits.splice(index, 1);
            this.scene.remove(nearest);
            this.eatenCount++;
            environment.playSound('eat.mp3', 0.6);
            this.lastEatTime = performance.now();
            
            // "Remember" this experience - reinforce the neural patterns that led here
            this.brain.reinforce(1.0); 
        }

        const camDist = this.group.position.distanceTo(this.scene.userData.cameraPos || this.group.position);
        this.buzzSound.volume = Math.max(0, Math.min(0.25, 1.5 / (1 + camDist)));
    }

    getStatus() {
        if (this.targetFood) {
            const d = this.group.position.distanceTo(this.targetFood.position);
            if (d < 3) return "Status: Learning/Feeding...";
            return "Status: Hunting...";
        }
        return "Status: Searching...";
    }
}