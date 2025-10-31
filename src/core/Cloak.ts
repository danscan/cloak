import { OpenAI } from 'openai/index.mjs';
import type { Config, Preference, Distribution, Candidate } from '../types/types';

/**
 * Rating scale constants
 * Used for evaluating content quality
 */
export const RATING = {
  /** Unacceptable or inappropriate content */
  REJECT: 0,
  /** Acceptable but low quality content */
  POOR: 1,
  /** Average quality content */
  FAIR: 2,
  /** Above average content */
  GOOD: 3,
  /** High quality content */
  GREAT: 4,
  /** Exceptional quality content */
  EXCELLENT: 5
};

/**
 * Default configuration values
 */
export const DEFAULT = {
  /** Number of candidates to generate */
  CANDIDATES: 5,
  /** Number of top candidates to review */
  REVIEWS: 3,
  /** Default system prompt */
  SYSTEM: 'You are a helpful assistant that writes content on behalf of the user.',
  /** Default creative tone */
  TONE: 'Be creative, engaging, and thoughtful in your responses.',
  /** Default maximum tokens for generation */
  MAX_COMPLETION_TOKENS: 500,
  /** Starting temperature for diversity */
  TEMPERATURE: 0.7,
  /** Temperature step increase per candidate */
  TEMPERATURE_STEP: 0.15,
  /** Default LLM to use */
  MODEL: 'gpt-4o',
  /** Threshold for high temperature cleanup */
  HIGH_TEMP_THRESHOLD: 1.2,
  /** Minimum number of preferences to exit bootstrapping */
  MIN_PREFS_FOR_OPTIMIZATION: 5
};

/**
 * Cloak - Core implementation of the DIVINER paper methodology
 * 
 * Implements a probabilistic rating system that evaluates content based on
 * user preferences and selects the optimal content through temperature-based
 * diversity generation.
 */
export class Cloak {
  /** System prompt used for generation and rating */
  private system: string;
  
  /** Creative tone prompt */
  private tone: string;
  
  /** Stored user preferences/ratings */
  private preferences: Preference[];
  
  /** OpenAI client */
  private openai: OpenAI;
  
  /** Number of candidates to generate */
  private candidates: number;
  
  /** Number of candidates to review */
  private reviews: number;
  
  /** Whether in bootstrapping mode (exploring vs. exploiting) */
  private bootstrapping: boolean;
  
  /** Maximum completion tokens for generation */
  private maxCompletionTokens: number;
  
  /** Base temperature for generation */
  private temperature: number;
  
  /** Temperature increment per candidate */
  private temperatureStep: number;
  
  /** Model to use for generation and prediction */
  private model: string;

  /**
   * Create a new Cloak instance
   * @param config - Optional configuration parameters
   */
  constructor(config?: Partial<Config>) {
    this.system = config?.system || DEFAULT.SYSTEM;
    this.tone = config?.tone || DEFAULT.TONE;
    this.preferences = [];
    this.openai = new OpenAI({});
    this.candidates = config?.candidates || DEFAULT.CANDIDATES;
    this.reviews = config?.reviews || DEFAULT.REVIEWS;
    this.maxCompletionTokens = config?.maxCompletionTokens || DEFAULT.MAX_COMPLETION_TOKENS;
    this.temperature = config?.temperature || DEFAULT.TEMPERATURE;
    this.temperatureStep = config?.temperatureStep || DEFAULT.TEMPERATURE_STEP;
    this.model = config?.model || DEFAULT.MODEL;
    this.bootstrapping = true; // Start in bootstrapping mode
  }

  /**
   * Get all stored user preferences
   * @returns Array of user preferences
   */
  getPreferences(): Preference[] {
    return this.preferences;
  }

  /**
   * Get the number of candidates to generate
   * @returns Number of candidates
   */
  getCandidates(): number {
    return this.candidates;
  }

  /**
   * Get the number of candidates to review
   * @returns Number of candidates to review
   */
  getReviews(): number {
    return this.reviews;
  }

  /**
   * Check if system is in bootstrapping mode
   * @returns Whether in bootstrapping mode
   */
  isBootstrapping(): boolean {
    return this.bootstrapping;
  }

  /**
   * Exit bootstrapping mode
   */
  exitBootstrap(): void {
    this.bootstrapping = false;
    console.log('Exited bootstrapping mode.');
  }

  /**
   * Set bootstrapping mode
   * @param value - Whether to enable bootstrapping
   */
  setBootstrap(value: boolean): void {
    this.bootstrapping = value;
    console.log(value ? 'Entered bootstrapping mode.' : 'Exited bootstrapping mode.');
  }

  /**
   * Get the system prompt
   * @returns Current system prompt
   */
  getSystem(): string {
    return this.system;
  }

  /**
   * Set the system prompt
   * @param prompt - New system prompt
   */
  setSystem(prompt: string): void {
    this.system = prompt;
    console.log('System updated.');
  }

  /**
   * Get the creative tone
   * @returns Current tone setting
   */
  getTone(): string {
    return this.tone;
  }

  /**
   * Set the creative tone
   * @param tone - New tone setting
   */
  setTone(tone: string): void {
    this.tone = tone;
    console.log('Tone updated.');
  }

  /**
   * Get the max completion tokens
   * @returns Current max tokens
   */
  getMaxCompletionTokens(): number {
    return this.maxCompletionTokens;
  }

  /**
   * Set the max completion tokens
   * @param tokens - New token limit
   */
  setMaxCompletionTokens(tokens: number): void {
    if (tokens > 0) {
      this.maxCompletionTokens = tokens;
      console.log(`Max completion tokens: ${tokens}`);
    } else {
      console.log('Max completion tokens must be positive.');
    }
  }

  /**
   * Get the base temperature
   * @returns Current temperature
   */
  getTemperature(): number {
    return this.temperature;
  }

  /**
   * Set the base temperature
   * @param temp - New temperature value
   */
  setTemperature(temp: number): void {
    if (temp > 0) {
      this.temperature = temp;
      console.log(`Temperature: ${temp}`);
    } else {
      console.log('Temperature must be positive.');
    }
  }

  /**
   * Get the temperature step increment
   * @returns Current step size
   */
  getTemperatureStep(): number {
    return this.temperatureStep;
  }

  /**
   * Set the temperature step increment
   * @param step - New step size
   */
  setTemperatureStep(step: number): void {
    this.temperatureStep = step;
    console.log(`Temperature step: ${step}`);
  }

  /**
   * Get the current model
   * @returns Model name
   */
  getModel(): string {
    return this.model;
  }

  /**
   * Set the model to use
   * @param model - New model name
   */
  setModel(model: string): void {
    this.model = model;
    console.log(`Model: ${model}`);
  }

  /**
   * Get the full configuration
   * @returns Current configuration
   */
  getConfig(): Config {
    return {
      system: this.system,
      tone: this.tone,
      maxCompletionTokens: this.maxCompletionTokens,
      candidates: this.candidates,
      reviews: this.reviews,
      temperature: this.temperature,
      temperatureStep: this.temperatureStep,
      model: this.model
    };
  }

  /**
   * Update multiple configuration options at once
   * @param config - Partial configuration object
   */
  updateConfig(config: Partial<Config>): void {
    if (typeof config.system === 'string') this.system = config.system;
    if (typeof config.tone === 'string') this.tone = config.tone;
    if (typeof config.maxCompletionTokens === 'number' && config.maxCompletionTokens > 0) 
      this.maxCompletionTokens = config.maxCompletionTokens;
    if (typeof config.candidates === 'number' && config.candidates > 0) 
      this.candidates = config.candidates;
    if (typeof config.reviews === 'number' && config.reviews > 0) 
      this.reviews = config.reviews;
    if (typeof config.temperature === 'number' && config.temperature > 0)
      this.temperature = config.temperature;
    if (typeof config.temperatureStep === 'number')
      this.temperatureStep = config.temperatureStep;
    if (typeof config.model === 'string')
      this.model = config.model;
    console.log('Config updated.');
  }

  /**
   * Save the current state to a string
   * @returns JSON string of current state
   */
  toJSON(): string {
    const state = {
      config: this.getConfig(),
      preferences: this.preferences
    };
    return JSON.stringify(state, null, 2);
  }

  /**
   * Load state from a JSON string
   * @param json - JSON string to load
   */
  fromJSON(json: string): void {
    try {
      const state = JSON.parse(json);
      if (state.config) this.updateConfig(state.config);
      if (state.preferences && Array.isArray(state.preferences)) {
        this.preferences = state.preferences;
        if (this.bootstrapping && this.preferences.length >= DEFAULT.MIN_PREFS_FOR_OPTIMIZATION) {
          this.exitBootstrap();
        }
      }
      console.log('State loaded successfully.');
    } catch (error) {
      console.error('Failed to load state:', error);
    }
  }

  /**
   * Sample a subset of preferences for context
   * @param count - Maximum number of samples to return
   * @returns Random subset of preferences
   */
  private samplePreferences(count: number = 5): Preference[] {
    if (this.preferences.length <= count) {
      return [...this.preferences];
    }
    return [...this.preferences].sort(() => 0.5 - Math.random()).slice(0, count);
  }

  /**
   * Get the bootstrap generation prompt
   * Used during initial exploration phase
   * @returns Prompt for bootstrap phase
   */
  private getBootstrapPrompt(): string {
    return `Generate bold, diverse content.
    
    Take creative risks and explore unique perspectives.
    
    ${this.tone}`;
  }

  /**
   * Get the generation prompt
   * Used for creative generation without constraining with preferences
   * @returns Prompt for normal generation
   */
  private getGenerationPrompt(): string {
    return `Generate content for the user.
    
    ${this.tone}
    
    Be direct and concise.`;
  }

  /**
   * Extract usable content from potentially messy high-temperature outputs
   * Only applied to candidates with temperature above a certain threshold
   * @param content - Original content
   * @param temperature - Temperature used for generation
   * @param prompt - Original prompt
   * @returns Cleaned content or original if below threshold
   */
  private async extractUsableContent(content: string, temperature: number, prompt: string): Promise<string> {
    // Only process high-temperature candidates
    if (temperature < DEFAULT.HIGH_TEMP_THRESHOLD) {
      return content;
    }

    console.log(`Cleaning high-temperature (${temperature.toFixed(2)}) output...`);
    
    try {
      const result = await this.openai.chat.completions.create({
        model: this.model,
        temperature: 0.2, // Use low temperature for extraction
        messages: [
          { 
            role: 'system', 
            content: `You are an AI assistant that extracts the most coherent, useful content from text that might contain mistakes, repetitions, or unrelated content.
            
            Your task is to:
            1. Identify the most coherent and relevant parts of the text
            2. Remove any obvious errors, repetitions, or unrelated content
            3. Produce a clean, coherent response that addresses the user's prompt
            4. Preserve the core message, style and tone of the original text. Do not change casing or attempt to improve semantics or grammar.
            5. DO NOT add your own content or change the meaning
            6. DO NOT remove creative or unique elements that are on-topic
            
            The user will provide a text sample that was generated in response to a prompt. Return ONLY the cleaned version with no explanation or commentary.
            
            If there is no coherent content, return the "(INCOHERENT)" keyword.`
          },
          { 
            role: 'user', 
            content: `Original prompt: "${prompt}"
            
            Generated response to clean up:
            ${content}`
          }
        ],
      });

      const cleanedContent = result.choices[0]?.message.content || content;
      return cleanedContent;
    } catch (error) {
      console.error("Error cleaning high-temperature output:", error);
      return content; // Return original if extraction fails
    }
  }

  /**
   * Predict the rating distribution for a piece of content
   * Core implementation of DIVINER's probability distribution extraction
   * @param prompt - Original prompt
   * @param response - Generated response
   * @returns Distribution of rating probabilities
   */
  async predictRating(prompt: string, response: string): Promise<Distribution> {
    // Sample preferences for context
    const samples = this.samplePreferences(Math.min(5, Math.ceil(this.preferences.length / 2)));
    const samplesText = samples.map((p) => 
      `- Prompt: "${p.prompt}"\n  Response: "${p.content}"\n  [Rating: ${p.rating}]`
    ).join('\n\n');

    const result = await this.openai.chat.completions.create({
      model: this.model,
      logprobs: true,
      top_logprobs: 6, // Get all possible rating probabilities
      max_tokens: 1,
      messages: [
        { 
          role: 'system', 
          content: `System: ${this.system}
          
          ${this.preferences.length > 0 ? `User ratings:
          ${samplesText}` : 'No ratings yet.'}
          
          Predict rating (0=rejected, 1=poor, 2=fair, 3=good, 4=great, 5=excellent):
          
          Prompt: "${prompt}"
          Response: "${response}"
          
          Return only: 0, 1, 2, 3, 4, or 5.` 
        },
        { role: 'user', content: 'Predict:' },
      ],
    });

    // Process distribution
    const distribution: Distribution = {};
    const logprobs = result.choices[0]?.logprobs?.content?.[0]?.top_logprobs || [];
    
    // Initialize ratings
    for (let i = 0; i <= 5; i++) {
      distribution[i] = 0;
    }
    
    // Set probabilities
    let total = 0;
    for (const lp of logprobs) {
      const token = lp.token.trim();
      const rating = parseInt(token);
      if (!isNaN(rating) && rating >= 0 && rating <= 5) {
        const prob = Math.exp(lp.logprob);
        distribution[rating] = prob;
        total += prob;
      }
    }
    
    // Normalize
    if (total > 0 && total !== 1) {
      for (let i = 0; i <= 5; i++) {
        distribution[i] = (distribution[i] || 0) / total;
      }
    }
    
    return distribution;
  }

  /**
   * Calculate the expected rating from a distribution
   * @param distribution - Distribution of rating probabilities
   * @returns Expected rating value
   */
  private calculateExpectedRating(distribution: Distribution): number {
    let expected = 0;
    for (let r = 0; r <= 5; r++) {
      expected += r * (distribution[r] || 0);
    }
    return expected;
  }

  /**
   * Generate multiple candidates for a prompt
   * Using temperature-based diversity from DIVINER
   * @param prompt - User prompt
   * @param instructions - Optional additional instructions
   * @returns Array of candidates sorted by expected rating
   */
  async generate(prompt: string, instructions: string = ''): Promise<Candidate[]> {
    console.log(`Generating ${this.candidates} candidates...`);
    
    const candidates: Candidate[] = [];
    const targetCount = this.candidates; // Target number of valid candidates
    let attempts = 0;
    const maxAttempts = this.candidates * 2; // Allow up to double the number of attempts
    
    // Generate candidates
    while (candidates.length < targetCount && attempts < maxAttempts) {
      attempts++;
      try {
        // Calculate temperature with a bias toward higher values as we make more attempts
        // This encourages more diversity if we're struggling to generate coherent content
        const baseIndex = candidates.length; // Use candidates.length as baseline for temperature increment
        const temperature = this.temperature + (baseIndex * this.temperatureStep);
        
        console.log(`Attempt ${attempts}/${maxAttempts} - Temperature: ${temperature.toFixed(2)}`);
        
        // Choose prompt style based on bootstrapping mode
        const systemPrompt = this.bootstrapping ? 
          this.getBootstrapPrompt() : 
          this.getGenerationPrompt();
          
        // Add instructions
        const finalPrompt = instructions 
          ? `${systemPrompt}\n\nAdditional: ${instructions}`
          : systemPrompt;

        const result = await this.openai.chat.completions.create({
          model: this.model,
          temperature,
          max_completion_tokens: this.maxCompletionTokens,
          messages: [
            { role: 'system', content: finalPrompt }, 
            { role: 'user', content: prompt }
          ],
        });

        let content = result.choices[0]?.message.content || '';
        if (content) {
          // For high temperature outputs, extract coherent content
          content = await this.extractUsableContent(content, temperature, prompt);
          
          // Skip incoherent content
          if (content.includes("(INCOHERENT)")) {
            console.log(`Candidate ${candidates.length+1} was incoherent, trying again...`);
            continue; // Try again with a different temperature
          }

          // Rate candidate using separate prediction
          const distribution = await this.predictRating(prompt, content);
          const expected = this.calculateExpectedRating(distribution);
          
          candidates.push({ 
            content, 
            expected, 
            distribution, 
            temperature 
          });
          
          console.log(`Candidate ${candidates.length}/${targetCount} - Temperature: ${temperature.toFixed(2)} - Expected: ${expected.toFixed(2)}`);
        }
      } catch (error) {
        console.error(`Error with attempt ${attempts}:`, error);
      }
    }

    // If we couldn't generate enough candidates, warn the user
    if (candidates.length < targetCount) {
      console.warn(`Warning: Only generated ${candidates.length}/${targetCount} valid candidates after ${attempts} attempts.`);
    }

    // Sort by expected rating - core to DIVINER's exploit-focus
    candidates.sort((a, b) => b.expected - a.expected);
    
    return candidates;
  }

  /**
   * Add a new preference to the system
   * @param prompt - Original prompt
   * @param content - Generated content
   * @param rating - User rating
   */
  addPreference(prompt: string, content: string, rating: number): void {
    this.preferences.push({ prompt, content, rating });
    
    // Exit bootstrapping when enough ratings
    if (this.bootstrapping && this.preferences.length >= DEFAULT.MIN_PREFS_FOR_OPTIMIZATION) {
      this.exitBootstrap();
    }
  }

  /**
   * Format a rating distribution for display
   * @param distribution - Distribution to format
   * @returns Formatted string representation
   */
  formatDistribution(distribution: Distribution): string {
    let output = 'Rating probabilities:\n';
    for (let i = 0; i <= 5; i++) {
      const prob = distribution[i] || 0;
      const percent = (prob * 100).toFixed(1);
      const bar = '#'.repeat(Math.round(prob * 20));
      output += `${i}: ${percent}% ${bar}\n`;
    }
    return output;
  }

  /**
   * Chat with the system - simple conversation mode
   * @param message - User message
   * @returns Assistant response
   */
  async chat(message: string): Promise<string> {
    const result = await this.openai.chat.completions.create({
      model: this.model,
      messages: [
        { 
          role: 'system', 
          content: `${this.system}
          
          Chat naturally with the user.
          Do not generate content unless asked.
          
          Available commands:
          - .gen <prompt> - generate content
          - .config - view/set configuration options
            (system, tone, candidates, reviews, temperature, temperatureStep, maxCompletionTokens, model)
          - .save/.load - save/load state` 
        },
        { role: 'user', content: message }
      ],
    });

    return result.choices[0]?.message.content || "Sorry, couldn't generate a response.";
  }

  /**
   * Detect preferences expressed in a message
   * @param message - User message
   * @returns Object with detected preference if found
   */
  async detectPreference(message: string): Promise<{ found: boolean; content: string; rating: number }> {
    const result = await this.openai.chat.completions.create({
      model: this.model,
      messages: [
        { 
          role: 'system', 
          content: `Find content preferences in user message.
          
          Examples:
          - "I like 'Hello world'"
          - "Please avoid 'Buy my product'"
          - "I prefer 'Dear Sir/Madam'"
          
          Extract:
          1. The content (quoted part)
          2. Rating from 0-5:
             - 0 = dislike/reject
             - 5 = strongly prefer
          
          If no preference: NONE
          If found: CONTENT: [text] RATING: [0-5]`
        },
        { role: 'user', content: message }
      ],
    });

    const response = result.choices[0]?.message.content || "";
    
    if (response.includes("NONE")) {
      return { found: false, content: "", rating: 0 };
    }
    
    const contentMatch = response.match(/CONTENT: (.*?) RATING:/s);
    const ratingMatch = response.match(/RATING: (\d+)/);
    
    if (contentMatch && ratingMatch && contentMatch[1] && ratingMatch[1]) {
      const content = contentMatch[1].trim();
      const rating = parseInt(ratingMatch[1]);
      
      if (content && !isNaN(rating) && rating >= 0 && rating <= 5) {
        return { found: true, content, rating };
      }
    }
    
    return { found: false, content: "", rating: 0 };
  }
} 
