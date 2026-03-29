/**
 * Simulates a brain with 40,000 neurons.
 * Uses a Reservoir Computing approach with Reinforcement Learning (Hebbian-like reward modulation).
 */
export class Brain {
    constructor() {
        this.size = 200; // 200 * 200 = 40,000
        this.numNeurons = this.size * this.size;
        this.states = new Float32Array(this.numNeurons);
        this.nextStates = new Float32Array(this.numNeurons);
        
        // Fixed internal reservoir weights (the "substrate" of the brain)
        this.weights = new Float32Array(this.numNeurons * 5); 
        for (let i = 0; i < this.weights.length; i++) {
            this.weights[i] = (Math.random() - 0.5) * 0.5;
        }

        this.inputWeights = new Float32Array(8 * this.numNeurons);
        for (let i = 0; i < 2000; i++) {
            const neuronIdx = Math.floor(Math.random() * this.numNeurons);
            const inputIdx = Math.floor(Math.random() * 8);
            this.inputWeights[inputIdx * this.numNeurons + neuronIdx] = Math.random() - 0.5;
        }

        // The Readout Layer is what "learns" from experience
        this.stride = 50; // Every 50th neuron contributes to output for performance (800 neurons per output)
        this.numReadoutNeurons = Math.floor(this.numNeurons / this.stride);
        this.outputWeights = new Float32Array(this.numReadoutNeurons * 4);
        
        // Eligibility traces: memory of recent neuron activity
        this.traces = new Float32Array(this.numReadoutNeurons);
        this.learningRate = 0.05;

        this.loadExperience();
        this.outputs = new Float32Array(4);
    }

    loadExperience() {
        const saved = localStorage.getItem('fly_brain_experience_v1');
        if (saved) {
            const data = JSON.parse(saved);
            for (let i = 0; i < this.outputWeights.length; i++) {
                this.outputWeights[i] = data[i];
            }
        } else {
            for (let i = 0; i < this.outputWeights.length; i++) {
                this.outputWeights[i] = (Math.random() - 0.5) * 0.2;
            }
        }
    }

    saveExperience() {
        localStorage.setItem('fly_brain_experience_v1', JSON.stringify(Array.from(this.outputWeights)));
    }

    /**
     * @param {Array} inputs - [distX, distY, distZ, velX, velY, velZ, altitude, light]
     */
    tick(inputs) {
        const s = this.size;
        for (let i = 0; i < this.numNeurons; i++) {
            const x = i % s;
            const y = (i / s) | 0;
            
            let sum = 0;
            if (x > 0) sum += this.states[i - 1] * this.weights[i * 5];
            if (x < s - 1) sum += this.states[i + 1] * this.weights[i * 5 + 1];
            if (y > 0) sum += this.states[i - s] * this.weights[i * 5 + 2];
            if (y < s - 1) sum += this.states[i + s] * this.weights[i * 5 + 3];
            
            sum += this.states[i] * 0.85; // Leakage

            for (let j = 0; j < inputs.length; j++) {
                sum += inputs[j] * this.inputWeights[j * this.numNeurons + i];
            }

            this.nextStates[i] = Math.tanh(sum);
        }

        const temp = this.states;
        this.states = this.nextStates;
        this.nextStates = temp;

        // Update eligibility traces (Short term memory of which neurons fired)
        for (let i = 0, idx = 0; i < this.numNeurons; i += this.stride, idx++) {
            this.traces[idx] = this.traces[idx] * 0.9 + this.states[i] * 0.1;
        }

        // Calculate outputs (Readout)
        this.outputs.fill(0);
        for (let j = 0; j < 4; j++) {
            let outSum = 0;
            const weightOffset = j * this.numReadoutNeurons;
            for (let i = 0; i < this.numReadoutNeurons; i++) {
                outSum += this.states[i * this.stride] * this.outputWeights[weightOffset + i];
            }
            this.outputs[j] = Math.tanh(outSum * 2);
        }

        return this.outputs;
    }

    /**
     * Reinforces behavior based on a reward signal.
     * Experience is updated by correlating recent neuron activity (traces) with the reward.
     */
    reinforce(amount) {
        for (let j = 0; j < 4; j++) {
            const weightOffset = j * this.numReadoutNeurons;
            const actionEffect = this.outputs[j];
            for (let i = 0; i < this.numReadoutNeurons; i++) {
                // Hebbian learning: Change = Rate * Reward * Trace * ActionDirection
                this.outputWeights[weightOffset + i] += this.learningRate * amount * this.traces[i] * actionEffect;
            }
        }
        this.saveExperience();
    }

    getVisualizationData() {
        return this.states;
    }
}