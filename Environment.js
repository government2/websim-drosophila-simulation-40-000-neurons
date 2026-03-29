import * as THREE from 'three';

export class Environment {
    constructor(scene) {
        this.scene = scene;
        this.trees = [];
        this.fruits = [];
        this.dayCycleDuration = 50 * 60; // 50 minutes in seconds
        this.time = this.dayCycleDuration / 2; // Start at noon
        
        this.initLights();
        this.initTerrain();
        this.spawnTrees(10);
        
        this.lastFruitDrop = 0;
        this.fruitDropInterval = 5 * 60; // 5 minutes
    }

    initLights() {
        this.sun = new THREE.DirectionalLight(0xffffff, 1);
        this.scene.add(this.sun);
        this.ambient = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(this.ambient);
        
        // Fog for atmosphere
        this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.01);
    }

    initTerrain() {
        const geometry = new THREE.PlaneGeometry(1000, 1000, 50, 50);
        // Add some noise to terrain
        const pos = geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            pos.setZ(i, Math.sin(x * 0.05) * Math.cos(y * 0.05) * 2);
        }
        geometry.computeVertexNormals();
        
        const material = new THREE.MeshStandardMaterial({ 
            color: 0x3a5a40, 
            roughness: 0.8,
            flatShading: true
        });
        const plane = new THREE.Mesh(geometry, material);
        plane.rotation.x = -Math.PI / 2;
        this.scene.add(plane);
    }

    spawnTrees(count) {
        const treeGeo = new THREE.CylinderGeometry(0.2, 0.5, 5, 8);
        const leafGeo = new THREE.SphereGeometry(2, 8, 8);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3728 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f });

        for (let i = 0; i < count; i++) {
            const tree = new THREE.Group();
            const trunk = new THREE.Mesh(treeGeo, trunkMat);
            trunk.position.y = 2.5;
            tree.add(trunk);

            const leaves = new THREE.Mesh(leafGeo, leafMat);
            leaves.position.y = 5;
            tree.add(leaves);

            const x = (Math.random() - 0.5) * 200;
            const z = (Math.random() - 0.5) * 200;
            tree.position.set(x, 0, z);
            
            this.scene.add(tree);
            this.trees.push(tree);
        }
    }

    dropFruit() {
        const tree = this.trees[Math.floor(Math.random() * this.trees.length)];
        const fruitGeo = new THREE.SphereGeometry(0.2, 8, 8);
        const fruitMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
        const fruit = new THREE.Mesh(fruitGeo, fruitMat);
        
        fruit.position.copy(tree.position);
        fruit.position.y = 5;
        
        // Physics properties
        fruit.userData = {
            velocity: new THREE.Vector3(0, 0, 0),
            isGrounded: false
        };

        this.scene.add(fruit);
        this.fruits.push(fruit);
        
        this.playSound('drop.mp3', 0.2);
    }

    update(dt) {
        this.time += dt;
        const cycleProgress = (this.time % this.dayCycleDuration) / this.dayCycleDuration;
        const sunAngle = cycleProgress * Math.PI * 2;
        
        // Position sun
        this.sun.position.set(
            Math.cos(sunAngle) * 100,
            Math.sin(sunAngle) * 100,
            20
        );
        
        // Colors based on sun height
        const dayColor = new THREE.Color(0x87ceeb);
        const nightColor = new THREE.Color(0x000105);
        const sunsetColor = new THREE.Color(0xff5f1f);
        
        let skyColor;
        const sunHeight = Math.sin(sunAngle);
        if (sunHeight > 0.2) skyColor = dayColor;
        else if (sunHeight > -0.2) skyColor = sunsetColor;
        else skyColor = nightColor;
        
        this.scene.background = skyColor;
        this.scene.fog.color = skyColor;
        this.sun.intensity = Math.max(0, sunHeight * 1.5);
        this.ambient.intensity = Math.max(0.1, sunHeight * 0.5 + 0.2);

        // Update Fruits Physics
        for (let i = this.fruits.length - 1; i >= 0; i--) {
            const f = this.fruits[i];
            if (!f.userData.isGrounded) {
                f.userData.velocity.y -= 9.81 * dt;
                f.position.addScaledVector(f.userData.velocity, dt);
                
                if (f.position.y < 0.2) {
                    f.position.y = 0.2;
                    f.userData.isGrounded = true;
                    f.userData.velocity.set(0, 0, 0);
                }
            }
        }

        // Fruit spawning logic
        if (this.time - this.lastFruitDrop > this.fruitDropInterval) {
            this.dropFruit();
            this.lastFruitDrop = this.time;
        }
    }

    getTimeString() {
        const totalMinutes = (this.time / this.dayCycleDuration) * 24 * 60;
        const hours = Math.floor(totalMinutes / 60) % 24;
        const minutes = Math.floor(totalMinutes % 60);
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }

    playSound(url, volume = 1) {
        const audio = new Audio(url);
        audio.volume = volume;
        audio.play().catch(() => {});
    }
}