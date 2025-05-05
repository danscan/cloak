/**
 * Configuration options for Cloak
 */
export type Config = {
  /**
   * The system prompt for the model
   */
  system: string;
  
  /**
   * The creative tone to use in generation
   */
  tone: string;
  
  /**
   * Maximum completion tokens for generation
   */
  maxCompletionTokens: number;
  
  /**
   * Number of candidates to generate
   */
  candidates: number;
  
  /**
   * Number of candidates to review
   */
  reviews: number;
  
  /**
   * Base temperature for generation
   */
  temperature: number;
  
  /**
   * Step size for temperature increases
   */
  temperatureStep: number;
  
  /**
   * The model to use
   */
  model: string;
};

/**
 * Stored user preference
 */
export type Preference = {
  /**
   * The original prompt
   */
  prompt: string;
  
  /**
   * The generated response
   */
  content: string;
  
  /**
   * The user rating (0-5)
   */
  rating: number;
};

/**
 * Rating distribution
 * Maps rating values to probabilities
 */
export type Distribution = {
  [key: number]: number;
};

/**
 * Generated candidate
 */
export type Candidate = {
  /**
   * The generated content
   */
  content: string;
  
  /**
   * Expected rating based on probability distribution
   */
  expected: number;
  
  /**
   * Distribution of rating probabilities
   */
  distribution: Distribution;
  
  /**
   * Temperature used to generate this candidate
   */
  temperature: number;
}; 