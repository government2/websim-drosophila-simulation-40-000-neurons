/**
 * Simulates a brain with 40,000 neurons.
 * To keep performance high, we use a Reservoir Computing approach (Echo State Network).
 * The neurons are arranged in a 200x200 grid.
 */
export class Brain {
    constructor() {
        this.size = 200; // 200 * 200 = 40,000
        this.numNeurons = this.size * this.size;
        this.states = new Float32Array(this.numNeurons);
        this.nextStates = new Float32Array(this.numNeurons);
        
        // Weights are sparse to allow real-time computation
        // Each neuron connects to its 4 neighbors plus some random long-range connections
        this.weights = new Float32Array(this.numNeurons * 5); 
        for (let i = 0; i < this.weights.length; i++) {
            this.weights[i] = (Math.random() - 0.5) * 0.5;
        }

        this.inputWeights = new Float32Array(8 * this.numNeurons); // 8 inputs
        // Random sparse input connections
        for (let i = 0; i < 1000; i++) {
            const neuronIdx = Math.floor(Math.random() * this.numNeurons);
            const inputIdx = Math.floor(Math.random() * 8);
            this.inputWeights[inputIdx * this.numNeurons + neuronIdx] = Math.random() - 0.5;
        }

        this.outputWeights = new Float32Array(this.numNeurons * 4); // 4 outputs
        for (let i = 0; i < 400; i++) {
            const neuronIdx = Math.floor(Math.random() * this.numNeurons);
            const outputIdx = Math.floor(Math.random() * 4);
            this.outputWeights[outputIdx * this.numNeurons + neuronIdx] = Math.random() - 0.5;
        }

        this.outputs = new Float32Array(4);
    }

    /**
     * @param {Array} inputs - [distX, distY, distZ, velX, velY, velZ, altitude, light]
     */
    tick(inputs) {
        // 1. Update states based on neighbors (Sparse recurrent dynamics)
        const s = this.size;
        for (let i = 0; i < this.numNeurons; i++) {
            const x = i % s;
            const y = Math.floor(i / s);
            
            let sum = 0;
            // Recurrent neighbor connections
            if (x > 0) sum += this.states[i - 1] * this.weights[i * 5];
            if (x < s - 1) sum += this.states[i + 1] * this.weights[i * 5 + 1];
            if (y > 0) sum += this.states[i - s] * this.weights[i * 5 + 2];
            if (y < s - 1) sum += this.states[i + s] * this.weights[i * 5 + 3];
            
            // Bias/Leak
            sum += this.states[i] * 0.9; 

            // Input integration
            for (let j = 0; j < inputs.length; j++) {
                sum += inputs[j] * this.inputWeights[j * this.numNeurons + i];
            }

            // Activation function (tanh)
            this.nextStates[i] = Math.tanh(sum);
        }

        // Swap buffers
        const temp = this.states;
        this.states = this.nextStates;
        this.nextStates = temp;

        // 2. Calculate outputs (Readout)
        this.outputs.fill(0);
        // Only sample a subset for performance or use a pre-summarized pool
        // To be real, let's sample the whole thing but sparsely
        for (let j = 0; j < 4; j++) {
            let outSum = 0;
            const stride = 100; // Check every 100th neuron for output read
            for (let i = 0; i < this.numNeurons; i += stride) {
                outSum += this.states[i] * this.outputWeights[j * this.numNeurons + i];
            }
            this.outputs[j] = Math.tanh(outSum * 10);
        }

        return this.outputs;
    }

    getVisualizationData() {
        return this.states;
    }
}