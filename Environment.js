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
        this.spawnTrees(15);
        
        this.lastFruitDrop = 0;
        this.fruitDropInterval = 5 * 60; // 5 minutes

        // Initial food drop
        for(let i=0; i<5; i++) this.dropFruit();
    }

    initLights() {
        this.sun = new THREE.DirectionalLight(0xffffff, 2.0); // Brighter sun
        this.sun.position.set(50, 100, 50);
        this.scene.add(this.sun);
        
        this.ambient = new THREE.AmbientLight(0xffffff, 0.8); // Brighter ambient
        this.scene.add(this.ambient);
        
        // Skybox
        const loader = new THREE.TextureLoader();
        loader.load('sky.png', (texture) => {
            texture.mapping = THREE.EquirectangularReflectionMapping;
            this.scene.background = texture;
        });

        // Softer, lighter fog
        this.scene.fog = new THREE.FogExp2(0xcceeff, 0.005);
    }

    initTerrain() {
        const geometry = new THREE.PlaneGeometry(1000, 1000, 60, 60);
        const pos = geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            pos.setZ(i, Math.sin(x * 0.05) * Math.cos(y * 0.05) * 1.5);
        }
        geometry.computeVertexNormals();
        
        const material = new THREE.MeshStandardMaterial({ 
            color: 0x88ab75, // Lighter, friendlier green
            roughness: 0.9,
            flatShading: true
        });
        const plane = new THREE.Mesh(geometry, material);
        plane.rotation.x = -Math.PI / 2;
        this.scene.add(plane);
    }

    spawnTrees(count) {
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x388e3c });

        for (let i = 0; i < count; i++) {
            const tree = new THREE.Group();
            
            const trunkGeo = new THREE.CylinderGeometry(0.3, 0.6, 6, 8);
            const trunk = new THREE.Mesh(trunkGeo, trunkMat);
            trunk.position.y = 3;
            tree.add(trunk);

            const leafGeo = new THREE.SphereGeometry(2.5, 8, 8);
            const leaves = new THREE.Mesh(leafGeo, leafMat);
            leaves.position.y = 6;
            tree.add(leaves);

            const x = (Math.random() - 0.5) * 300;
            const z = (Math.random() - 0.5) * 300;
            tree.position.set(x, 0, z);
            
            this.scene.add(tree);
            this.trees.push(tree);
        }
    }

    dropFruit() {
        const tree = this.trees[Math.floor(Math.random() * this.trees.length)];
        const fruitGeo = new THREE.SphereGeometry(0.25, 8, 8);
        const fruitMat = new THREE.MeshStandardMaterial({ color: 0xff4444, emissive: 0x330000 });
        const fruit = new THREE.Mesh(fruitGeo, fruitMat);
        
        fruit.position.copy(tree.position);
        fruit.position.y = 6;
        
        fruit.userData = {
            velocity: new THREE.Vector3((Math.random()-0.5)*2, 0, (Math.random()-0.5)*2),
            isGrounded: false
        };

        this.scene.add(fruit);
        this.fruits.push(fruit);
    }

    update(dt) {
        this.time += dt;
        const cycleProgress = (this.time % this.dayCycleDuration) / this.dayCycleDuration;
        const sunAngle = cycleProgress * Math.PI * 2;
        
        this.sun.position.set(
            Math.cos(sunAngle) * 200,
            Math.sin(sunAngle) * 200,
            100
        );
        
        const sunHeight = Math.sin(sunAngle);
        
        // If we don't have the sky texture yet, use colors
        if (!this.scene.background || !(this.scene.background instanceof THREE.Texture)) {
            const dayColor = new THREE.Color(0x87ceeb);
            const nightColor = new THREE.Color(0x000105);
            const sunsetColor = new THREE.Color(0xffaa88);
            let skyColor;
            if (sunHeight > 0.3) skyColor = dayColor;
            else if (sunHeight > -0.1) skyColor = sunsetColor;
            else skyColor = nightColor;
            this.scene.background = skyColor;
            this.scene.fog.color = skyColor;
        }
        
        this.sun.intensity = Math.max(0, sunHeight * 2.5);
        this.ambient.intensity = Math.max(0.2, sunHeight * 0.6 + 0.4);

        for (let i = this.fruits.length - 1; i >= 0; i--) {
            const f = this.fruits[i];
            if (!f.userData.isGrounded) {
                f.userData.velocity.y -= 9.81 * dt;
                f.position.addScaledVector(f.userData.velocity, dt);
                
                if (f.position.y < 0.25) {
                    f.position.y = 0.25;
                    f.userData.isGrounded = true;
                    f.userData.velocity.set(0, 0, 0);
                    this.playSound('drop.mp3', 0.1);
                }
            }
        }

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