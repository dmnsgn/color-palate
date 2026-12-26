import { n as __exportAll } from "./_chunks/rolldown-runtime-BEQ8ve44.js";

var distance_exports = /* @__PURE__ */ __exportAll({
	chebyshev: () => chebyshev,
	cosine: () => cosine,
	euclidean: () => euclidean,
	manhattan: () => manhattan,
	squaredEuclidean: () => squaredEuclidean
});
/** @module distance */
/**
* Distance between the points at `aOffset` in `a` and `bOffset` in `b`.
*
* @callback Distance
* @param {ArrayLike<number>} a
* @param {number} aOffset Index of the first component in `a`.
* @param {ArrayLike<number>} b
* @param {number} bOffset Index of the first component in `b`.
* @param {number} dimension
* @returns {number}
*/
/** @type {Distance} */
function squaredEuclidean(a, aOffset, b, bOffset, dimension) {
	let sum = 0;
	for (let k = 0; k < dimension; k++) {
		const delta = a[aOffset + k] - b[bOffset + k];
		sum += delta * delta;
	}
	return sum;
}
/** @type {Distance} */
function euclidean(a, aOffset, b, bOffset, dimension) {
	return Math.sqrt(squaredEuclidean(a, aOffset, b, bOffset, dimension));
}
/** @type {Distance} */
function manhattan(a, aOffset, b, bOffset, dimension) {
	let sum = 0;
	for (let k = 0; k < dimension; k++) sum += Math.abs(a[aOffset + k] - b[bOffset + k]);
	return sum;
}
/** @type {Distance} */
function chebyshev(a, aOffset, b, bOffset, dimension) {
	let max = 0;
	for (let k = 0; k < dimension; k++) max = Math.max(max, Math.abs(a[aOffset + k] - b[bOffset + k]));
	return max;
}
/**
* One minus the cosine similarity, between 0 and 2.
*
* @type {Distance}
*/
function cosine(a, aOffset, b, bOffset, dimension) {
	let dot = 0;
	let aNorm = 0;
	let bNorm = 0;
	for (let k = 0; k < dimension; k++) {
		const x = a[aOffset + k];
		const y = b[bOffset + k];
		dot += x * y;
		aNorm += x * x;
		bNorm += y * y;
	}
	return aNorm && bNorm ? 1 - dot / Math.sqrt(aNorm * bNorm) : 1;
}

/** @module typedArrayReserve */
/**
* @typedef {Int8Array
*   | Uint8Array
*   | Uint8ClampedArray
*   | Int16Array
*   | Uint16Array
*   | Int32Array
*   | Uint32Array
*   | Float32Array
*   | Float64Array
*   | BigInt64Array
*   | BigUint64Array} TypedArray
*/
/**
* Typed array of at least `length` elements: `array` when long enough, a new
* array of the same type otherwise.
*
* @param {TypedArray} array
* @param {number} length
* @param {boolean} [copy=false] Copy the values of `array`.
* @param {number} [factor=1.5] Growth factor, above 1. Higher is faster and
*   uses more memory.
* @returns {TypedArray}
* @alias module:typedArrayReserve
* @see Cormen, T. H., Leiserson, C. E., Rivest, R. L., & Stein, C. (2009). Introduction to algorithms (3rd ed.), §17.4 Dynamic tables. MIT Press.
*/
function typedArrayReserve(array, length, copy = false, factor = 1.5) {
	if (array.length >= length) return array;
	const reserved = new array.constructor(Math.max(length, Math.ceil(array.length * factor)));
	if (copy) reserved.set(array);
	return reserved;
}

/** @module utils */
var utils_exports = /* @__PURE__ */ __exportAll({
	gather: () => gather,
	meanVariance: () => meanVariance,
	nearestCentroid: () => nearestCentroid,
	normalize: () => normalize,
	relocateEmptyClusters: () => relocateEmptyClusters,
	resize: () => resize,
	scaledTolerance: () => scaledTolerance,
	weightOf: () => weightOf
});
/**
* Typed array of exactly `length` elements, reusing the storage of `array` when
* large enough. A new view is only created when the length changes.
*
* @template {Float64Array | Int32Array | Uint32Array} T
* @param {T} array
* @param {number} length
* @returns {T}
*/
function resize(array, length) {
	if (array.length === length) return array;
	const Constructor = array.constructor;
	const storage = new Constructor(array.buffer);
	return typedArrayReserve(storage, length).subarray(0, length);
}
/**
* Copy the points at `indices` into `out`, contiguously.
*
* @param {ArrayLike<number>} points
* @param {ArrayLike<number>} indices
* @param {number} count Number of indices to copy.
* @param {number} dimension
* @param {Float64Array} out Receives `count * dimension` components.
* @returns {Float64Array}
*/
function gather(points, indices, count, dimension, out) {
	for (let s = 0; s < count; s++) for (let a = 0; a < dimension; a++) out[s * dimension + a] = points[indices[s] * dimension + a];
	return out;
}
/**
* Index of the nearest of `k` centroids. Ties go to the lowest index.
*
* @param {ArrayLike<number>} points
* @param {number} offset Index of the first component of the point.
* @param {Float64Array} centroids
* @param {number} k
* @param {number} dimension
* @param {import("./distance.js").Distance} distance
* @param {Float64Array} [out] Receives the distance to the nearest centroid at
*   index 0.
* @returns {number}
*/
function nearestCentroid(points, offset, centroids, k, dimension, distance, out) {
	let min = Infinity;
	let label = 0;
	for (let c = 0; c < k; c++) {
		const d = distance(points, offset, centroids, c * dimension, dimension);
		if (d < min) {
			min = d;
			label = c;
		}
	}
	if (out) out[0] = min;
	return label;
}
/**
* Mean of the variances of each axis.
*
* @param {ArrayLike<number>} points
* @param {number} count
* @param {number} dimension
* @returns {number}
*/
function meanVariance(points, count, dimension) {
	let total = 0;
	for (let a = 0; a < dimension; a++) {
		let mean = 0;
		for (let i = 0; i < count; i++) mean += points[i * dimension + a];
		mean /= count;
		let variance = 0;
		for (let i = 0; i < count; i++) variance += (points[i * dimension + a] - mean) ** 2;
		total += variance / count;
	}
	return total / dimension;
}
/**
* Absolute tolerance on the sum of squared centroid shifts: `tolerance` times
* the mean variance of the axes, as in scikit-learn, so that it doesn't depend
* on the scale of the points. 0 when `tolerance` is 0.
*
* @param {ArrayLike<number>} points
* @param {number} count
* @param {number} dimension
* @param {number} tolerance
* @returns {number}
*/
function scaledTolerance(points, count, dimension, tolerance) {
	return tolerance ? tolerance * meanVariance(points, count, dimension) : 0;
}
/**
* Normalize points to unit length. Zero vectors are kept.
*
* @param {Float64Array} points
* @param {number} count
* @param {number} dimension
*/
function normalize(points, count, dimension) {
	for (let i = 0; i < count; i++) {
		const offset = i * dimension;
		let norm = 0;
		for (let a = 0; a < dimension; a++) norm += points[offset + a] ** 2;
		if (!norm) continue;
		norm = Math.sqrt(norm);
		for (let a = 0; a < dimension; a++) points[offset + a] /= norm;
	}
}
/**
* Move each empty cluster to the point farthest from its centroid, as in
* scikit-learn. Points are taken once, farthest first.
*
* @param {Float64Array} sizes Cluster weights: 0 when empty.
* @param {Float64Array} distances Distance of each point to its centroid. Moved
*   points are set to 0.
* @param {number} count
* @param {function(number, number): void} move Called with a point index and
*   the empty cluster.
*/
function relocateEmptyClusters(sizes, distances, count, move) {
	for (let c = 0; c < sizes.length; c++) {
		if (sizes[c] > 0) continue;
		let farthest = 0;
		for (let i = 1; i < count; i++) if (distances[i] > distances[farthest]) farthest = i;
		if (distances[farthest] <= 0) return;
		distances[farthest] = 0;
		move(farthest, c);
	}
}
/**
* Weight of a point: 1 without weights.
*
* @param {ArrayLike<number> | undefined} weights
* @param {number} i
* @returns {number}
*/
const weightOf = (weights, i) => weights ? weights[i] : 1;

/** @module init */
var init_exports = /* @__PURE__ */ __exportAll({
	build: () => build,
	farthestFirst: () => farthestFirst,
	kMeansPlusPlus: () => kMeansPlusPlus,
	randomPoints: () => randomPoints
});
/**
* Options given by the clusterings to their `init`. Each initialization reads
* the ones it needs.
*
* @typedef {object} InitOptions
* @property {number} [dimension=3] Number of components per point.
* @property {function(): number} [random=Math.random] Uniform random number in
*   [0, 1).
* @property {Uint32Array} [indices] Receives the selected point indices. Reuse
*   it to avoid allocating.
* @property {ArrayLike<number>} [weights] Weight of each point.
* @property {import("./distance.js").Distance} [distance] Distance of the
*   clustering objective.
* @property {Float64Array} [distances] Scratch buffer of at least one element
*   per point.
*/
/**
* Select `k` distinct points to initialize a clustering, such as
* `kMeansPlusPlus`. Wrap one to set its own options: `(points, k, options) =>
* kMeansPlusPlus(points, k, { ...options, localTrials: 1 })`.
*
* @callback Init
* @param {ArrayLike<number>} points Flat array of point components.
* @param {number} k
* @param {InitOptions} options
* @returns {ArrayLike<number>} Indices of the selected points.
*/
/**
* Pick `k` distinct points uniformly (Forgy initialization).
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {number} k
* @param {InitOptions} [options]
* @returns {Uint32Array} Indices of the selected points.
* @see Forgy, E. W. (1965). Cluster analysis of multivariate data: efficiency versus interpretability of classifications. Biometrics, 21, 768–769.
* @see Bentley, J., & Floyd, R. W. (1987). Programming pearls: a sample of brilliance. Communications of the ACM, 30(9), 754–757. https://doi.org/10.1145/30401.315746 (sampling without replacement)
*/
function randomPoints(points, k, { dimension = 3, random = Math.random, indices = new Uint32Array(k) } = {}) {
	const count = Math.floor(points.length / dimension);
	for (let s = 0, j = count - k; j < count; s++, j++) {
		const t = Math.floor(random() * (j + 1));
		let taken = false;
		for (let p = 0; p < s; p++) if (indices[p] === t) {
			taken = true;
			break;
		}
		indices[s] = taken ? j : t;
	}
	return indices;
}
/**
* @typedef {object} KMeansPlusPlusOptions
* @property {import("./distance.js").Distance} [distance=squaredEuclidean]
*   Points are sampled proportionally to their distance to the nearest selected
*   point: squared Euclidean for k-means, Manhattan for k-medians.
* @property {number} [localTrials] Candidates sampled per point, keeping the
*   one reducing the potential the most. Defaults to 2 + ln(k) like the
*   authors' and scikit-learn's implementations. 1 is the paper's algorithm.
*/
/**
* Pick `k` points spread out by D² sampling (k-means++).
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {number} k
* @param {InitOptions & KMeansPlusPlusOptions} [options]
* @returns {Uint32Array} Indices of the selected points.
* @see Arthur, D., & Vassilvitskii, S. (2007). k-means++: the advantages of careful seeding. Proceedings of the Eighteenth Annual ACM-SIAM Symposium on Discrete Algorithms, 1027–1035. https://dl.acm.org/doi/10.5555/1283383.1283494
* @see https://github.com/scikit-learn/scikit-learn/blob/1.7.2/sklearn/cluster/_kmeans.py (greedy local trials)
*/
function kMeansPlusPlus(points, k, { dimension = 3, random = Math.random, indices = new Uint32Array(k), weights, distance = squaredEuclidean, localTrials = 2 + Math.floor(Math.log(k)), distances } = {}) {
	const count = Math.floor(points.length / dimension);
	const closest = distances && distances.length >= count ? distances : new Float64Array(count);
	const sample = (target, potentials) => {
		let cumulative = 0;
		for (let i = 0; i < count; i++) {
			cumulative += weightOf(weights, i) * (potentials ? potentials[i] : 1);
			if (cumulative >= target) return i;
		}
		return count - 1;
	};
	let total = 0;
	for (let i = 0; i < count; i++) total += weightOf(weights, i);
	const first = sample(random() * total);
	indices[0] = first;
	let potential = 0;
	for (let i = 0; i < count; i++) {
		closest[i] = distance(points, i * dimension, points, first * dimension, dimension);
		potential += weightOf(weights, i) * closest[i];
	}
	for (let c = 1; c < k; c++) {
		let best = -1;
		let bestPotential = Infinity;
		for (let trial = 0; trial < localTrials; trial++) {
			const candidate = sample(random() * potential, closest);
			let candidatePotential = 0;
			for (let i = 0; i < count; i++) {
				const d = distance(points, i * dimension, points, candidate * dimension, dimension);
				candidatePotential += weightOf(weights, i) * Math.min(closest[i], d);
			}
			if (candidatePotential < bestPotential) {
				bestPotential = candidatePotential;
				best = candidate;
			}
		}
		indices[c] = best;
		potential = 0;
		for (let i = 0; i < count; i++) {
			const d = distance(points, i * dimension, points, best * dimension, dimension);
			if (d < closest[i]) closest[i] = d;
			potential += weightOf(weights, i) * closest[i];
		}
	}
	return indices;
}
/**
* @typedef {object} FarthestFirstOptions
* @property {import("./distance.js").Distance} [distance=squaredEuclidean]
* @property {number} [first] Index of the first point. Random when omitted.
* @property {Int32Array} [labels] Receives the position in `indices` of the
*   nearest selected point of each point.
*/
/**
* Pick `k` points, each the farthest from the ones already selected
* (farthest-first traversal, maximin initialization).
*
* Also a 2-approximation of the k-center problem. `distances` receives the
* distance of each point to its nearest selected point.
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {number} k
* @param {InitOptions & FarthestFirstOptions} [options]
* @returns {Uint32Array} Indices of the selected points.
* @see Gonzalez, T. F. (1985). Clustering to minimize the maximum intercluster distance. Theoretical Computer Science, 38, 293–306. https://doi.org/10.1016/0304-3975(85)90224-5
* @see Katsavounidis, I., Kuo, C.-C. J., & Zhang, Z. (1994). A new initialization technique for generalized Lloyd iteration. IEEE Signal Processing Letters, 1(10), 144–146. https://doi.org/10.1109/97.329844
*/
function farthestFirst(points, k, { dimension = 3, random = Math.random, indices = new Uint32Array(k), distance = squaredEuclidean, first, distances, labels } = {}) {
	const count = Math.floor(points.length / dimension);
	const nearest = distances && distances.length >= count ? distances : new Float64Array(count);
	nearest.fill(Infinity, 0, count);
	labels?.fill(0, 0, count);
	let next = first ?? Math.floor(random() * count);
	for (let c = 0; c < k; c++) {
		indices[c] = next;
		let farthest = 0;
		for (let i = 0; i < count; i++) {
			const d = distance(points, i * dimension, points, next * dimension, dimension);
			if (d < nearest[i]) {
				nearest[i] = d;
				if (labels) labels[i] = c;
			}
			if (nearest[i] > nearest[farthest]) farthest = i;
		}
		next = farthest;
	}
	return indices;
}
let buildColumn = /* @__PURE__ */ new Float64Array(0);
/**
* @typedef {object} BuildOptions
* @property {import("./distance.js").Distance} [distance=euclidean]
* @property {ArrayLike<number>} [dissimilarities] Precomputed `count * count`
*   dissimilarity matrix, row-major. Skips `distance`.
*/
/**
* Pick `k` points greedily, each reducing the sum of distances of the points to
* their nearest selected one the most (PAM BUILD), in O(k n²).
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {number} k
* @param {InitOptions & BuildOptions} [options]
* @returns {Uint32Array} Indices of the selected points.
* @see Kaufman, L., & Rousseeuw, P. J. (1990). Partitioning around medoids (program PAM). In Finding groups in data: an introduction to cluster analysis, 68–125. Wiley. https://doi.org/10.1002/9780470316801.ch2
*/
function build(points, k, { dimension = 3, indices = new Uint32Array(k), distance = euclidean, dissimilarities, distances } = {}) {
	const count = Math.floor(points.length / dimension);
	const nearest = distances && distances.length >= count ? distances : new Float64Array(count);
	const column = buildColumn = resize(buildColumn, count);
	const fillColumn = (i) => {
		if (dissimilarities) for (let j = 0; j < count; j++) column[j] = dissimilarities[j * count + i];
		else for (let j = 0; j < count; j++) column[j] = distance(points, j * dimension, points, i * dimension, dimension);
		column[i] = 0;
	};
	let best = 0;
	let bestSum = Infinity;
	for (let i = 0; i < count; i++) {
		fillColumn(i);
		let sum = 0;
		for (let j = 0; j < count; j++) sum += column[j];
		if (i === 0 || sum < bestSum) {
			bestSum = sum;
			best = i;
		}
	}
	indices[0] = best;
	fillColumn(best);
	nearest.set(column);
	let added = 1;
	for (; added < k; added++) {
		best = 0;
		bestSum = 0;
		for (let i = 0; i < count; i++) {
			fillColumn(i);
			let sum = 0;
			for (let j = 0; j < count; j++) if (column[j] < nearest[j]) sum += column[j] - nearest[j];
			if (i === 0 || sum < bestSum) {
				bestSum = sum;
				best = i;
			}
		}
		if (bestSum >= 0) break;
		fillColumn(best);
		for (let j = 0; j < count; j++) if (column[j] < nearest[j]) nearest[j] = column[j];
		indices[added] = best;
	}
	for (let i = 0; i < count && added < k; i++) if (!indices.subarray(0, added).includes(i)) indices[added++] = i;
	return indices;
}

/** @module clustering */
/** @typedef {Float32Array | Float64Array | number[]} Points */
/** @typedef {ArrayLike<number>} Position */
/** @typedef {Float32Array | Float64Array | number[]} Weights */
/**
* Empty cluster handling: move it to the point farthest from its centroid, as
* in scikit-learn, or keep its centroid with a size of 0.
*
* @typedef {"farthest" | "keep"} EmptyClusters
*/
/**
* @typedef {object} ClusteringOptions
* @property {number} [dimension=3] Number of components per point.
* @property {number} [k=8] Number of clusters. scikit-learn's default.
* @property {function(): number} [random=Math.random] Uniform random number in
*   [0, 1). Pass a seeded generator for reproducible results.
*/
/**
* @typedef {object} InitializedOptions
* @property {import("./init.js").Init} [init=kMeansPlusPlus] Centroids
*   initialization when `fit` isn't given centroids, from the `init` namespace
*   or custom.
*/
/**
* @typedef {object} BaseOptions
* @property {import("./distance.js").Distance} [distance=squaredEuclidean]
*   Distance of the points to the centroids.
*/
/**
* @typedef {object} FitOptions
* @property {Weights} [weights] Weight of each point. All 1 when omitted.
* @property {ArrayLike<number>} [centroids] Initial centroids, `k * dimension`
*   components. Skips `init`.
*/
/**
* Shared state and nearest centroid queries of all clusterings. Subclasses
* implement `fit`.
*/
var Clustering = class {
	/**
	* Number of components per point.
	*
	* @type {number}
	*/
	dimension;
	/**
	* Number of clusters.
	*
	* @type {number}
	*/
	k;
	/**
	* Uniform random number in [0, 1).
	*
	* @type {function(): number}
	*/
	random;
	/**
	* Distance assigning points to centroids.
	*
	* @type {import("./distance.js").Distance}
	*/
	distance;
	/**
	* Centroids initialization.
	*
	* @type {import("./init.js").Init}
	*/
	init;
	/**
	* Flat cluster centers of the last fit, `k * dimension` components.
	*
	* @type {Float64Array}
	*/
	centroids = /* @__PURE__ */ new Float64Array(0);
	/**
	* Cluster of each point of the last fit.
	*
	* @type {Int32Array}
	*/
	labels = /* @__PURE__ */ new Int32Array(0);
	/**
	* Sum of the point weights of each cluster: point counts without weights. 0
	* for an empty cluster.
	*
	* @type {Float64Array}
	*/
	sizes = /* @__PURE__ */ new Float64Array(0);
	/**
	* Number of points of the last fit.
	*
	* @type {number}
	*/
	count = 0;
	/**
	* Objective minimized by the last fit. Lower is better.
	*
	* @type {number}
	*/
	cost = 0;
	/**
	* Iterations run by the last fit.
	*
	* @type {number}
	*/
	iterations = 0;
	/**
	* Whether the last fit converged before its iterations limit.
	*
	* @type {boolean}
	*/
	converged = false;
	/**
	* Scratch distances, one per point.
	*
	* @type {Float64Array}
	* @protected
	*/
	_distances = /* @__PURE__ */ new Float64Array(0);
	/**
	* Selected point indices of the initialization.
	*
	* @type {Uint32Array}
	* @protected
	*/
	_indices = /* @__PURE__ */ new Uint32Array(0);
	/** @param {ClusteringOptions & InitializedOptions & BaseOptions} [options] */
	constructor({ dimension = 3, k = 8, random = Math.random, distance = squaredEuclidean, init = kMeansPlusPlus } = {}) {
		this.dimension = dimension;
		this.k = k;
		this.random = random;
		this.distance = distance;
		this.init = init;
	}
	/**
	* Cluster points. Buffers are reused across fits.
	*
	* @abstract
	* @param {Points} points Flat array of point components, `dimension` per
	*   point.
	* @param {object} [options]
	* @returns {this}
	*/
	fit(points, options) {
		throw new Error("Not implemented");
	}
	/**
	* Index of the nearest centroid of a single position, such as a new point:
	* the Voronoi cell containing it.
	*
	* @param {Position} position
	* @returns {number}
	*/
	predict(position) {
		const { centroids, k, dimension, distance } = this;
		return nearestCentroid(position, 0, centroids, k, dimension, distance);
	}
	/**
	* Index of the nearest centroid of each point, such as labelling a full
	* dataset after fitting a sample. scikit-learn's `predict`.
	*
	* @param {Points} points Flat array of point components.
	* @param {Int32Array} [out] Receives the indices. Reuse it to avoid
	*   allocating.
	* @returns {Int32Array}
	*/
	assign(points, out) {
		const { centroids, k, dimension, distance } = this;
		const count = Math.floor(points.length / dimension);
		out ??= new Int32Array(count);
		for (let i = 0; i < count; i++) out[i] = nearestCentroid(points, i * dimension, centroids, k, dimension, distance);
		return out;
	}
	/**
	* Size the buffers for `points`.
	*
	* @param {Points} points
	* @protected
	*/
	_prepare(points) {
		const { k, dimension } = this;
		const count = Math.floor(points.length / dimension);
		if (!Number.isInteger(k) || k < 1 || k > count) throw new RangeError(`k must be an integer between 1 and ${count}.`);
		this.count = count;
		this.centroids = resize(this.centroids, k * dimension);
		this.labels = resize(this.labels, count);
		this.sizes = resize(this.sizes, k);
		this._distances = resize(this._distances, count);
		this._indices = resize(this._indices, k);
		this.iterations = 0;
		this.converged = false;
	}
	/**
	* Select `k` points with `init` into `indices`.
	*
	* @param {Points} points
	* @param {Uint32Array} indices
	* @param {import("./init.js").InitOptions} options Distance of the objective
	*   and other options of the clustering.
	* @protected
	*/
	_initIndices(points, indices, options) {
		const { k, dimension, random } = this;
		const selected = this.init(points, k, {
			dimension,
			random,
			indices,
			distances: this._distances,
			...options
		});
		if (selected !== indices) indices.set(selected);
	}
	/**
	* Copy the points at `indices` into `centroids`.
	*
	* @param {Points} points
	* @param {ArrayLike<number>} indices
	* @protected
	*/
	_setCentroids(points, indices) {
		gather(points, indices, this.k, this.dimension, this.centroids);
	}
	/**
	* Set the initial centroids: the given ones, or selected points.
	*
	* @param {Points} points
	* @param {FitOptions} options
	* @param {import("./distance.js").Distance} distance Distance of the
	*   objective, for the initialization.
	* @protected
	*/
	_initCentroids(points, { weights, centroids }, distance) {
		const { k, dimension } = this;
		if (centroids) {
			if (centroids.length !== k * dimension) throw new RangeError(`centroids must have ${k * dimension} components.`);
			this.centroids.set(centroids);
			return;
		}
		this._initIndices(points, this._indices, {
			weights,
			distance
		});
		this._setCentroids(points, this._indices);
	}
	/**
	* Alternate assignments and centroid updates (Lloyd iterations) until no
	* label changes or the centroids shift by `tolerance` at most.
	*
	* @param {number} maxIterations
	* @param {number} tolerance Absolute tolerance on the sum of squared centroid
	*   shifts. See `utils.scaledTolerance`.
	* @param {function(boolean): boolean} assign Called with whether an update
	*   follows. Returns whether a label changed.
	* @param {function(): number} update Returns the sum of squared centroid
	*   shifts.
	* @protected
	*/
	_iterate(maxIterations, tolerance, assign, update) {
		let strict = false;
		let shift = 0;
		for (let i = 0; i < maxIterations; i++) {
			const changed = assign(true) || i === 0;
			shift = update();
			this.iterations = i + 1;
			if (!changed) {
				strict = true;
				break;
			}
			if (shift <= tolerance) break;
		}
		if (!strict) assign(false);
		this.converged = strict || shift <= tolerance;
	}
	/**
	* Fill `sizes` from `labels`.
	*
	* @param {Points} points
	* @param {Weights} [weights]
	* @returns {number} Weighted sum of the distances of the points to their
	*   centroid.
	* @protected
	*/
	_tally(points, weights) {
		const { centroids, labels, sizes, count, dimension, distance } = this;
		sizes.fill(0);
		let sum = 0;
		for (let i = 0; i < count; i++) {
			const w = weightOf(weights, i);
			sizes[labels[i]] += w;
			sum += w * distance(points, i * dimension, centroids, labels[i] * dimension, dimension);
		}
		return sum;
	}
};

/** @module kMeans */
/**
* Nearest neighbour structure over the centroids, such as a spatial-partition
* `KdTree`.
*
* @typedef {object} CentroidIndex
* @property {function(Float64Array): void} build Index the centroids.
* @property {function(ArrayLike<number>, number, number, number[]): number[]} queryNearest
*   Called with a position, `k`, a maximum distance and an output array. Returns
*   the indices of the `k` nearest centroids.
*/
/**
* @typedef {object} KMeansOptions
* @property {"lloyd" | "elkan" | "hamerly"} [algorithm="hamerly"] Same
*   clusters, different speed. Hamerly stores 2 bounds per point: fastest in
*   low dimension. Elkan stores `k` bounds per point: fastest in high dimension
*   with many clusters. Lloyd stores none and is the only one using `index`.
* @property {number} [maxIterations=300] Scikit-learn's default.
* @property {number} [tolerance=1e-4] Stop when the sum of squared centroid
*   shifts falls under `tolerance` times the mean variance of the axes.
*   scikit-learn's default: cuts the tail of vanishing shifts before labels
*   settle. 0 runs until no point changes cluster.
* @property {import("./clustering.js").EmptyClusters} [emptyClusters="farthest"]
* @property {boolean} [spherical=false] Cluster directions: points and
*   centroids are normalized and compared by cosine distance.
* @property {CentroidIndex} [index] Lloyd only. Rebuilt over the centroids at
*   each iteration, with the same `dimension`: faster with hundreds of
*   clusters. Equidistant centroids may break ties differently.
*/
/**
* K-means clustering: minimize the sum of squared distances of the points to
* their cluster mean.
*
* Best for compact, similarly sized clusters, color quantization and centroidal
* Voronoi tessellations (Lloyd relaxation).
*
* @augments {Clustering}
* @see Lloyd, S. P. (1982). Least squares quantization in PCM. IEEE Transactions on Information Theory, 28(2), 129–137. https://doi.org/10.1109/TIT.1982.1056489
* @see MacQueen, J. (1967). Some methods for classification and analysis of multivariate observations. Proceedings of the Fifth Berkeley Symposium on Mathematical Statistics and Probability, 1, 281–297.
* @see Elkan, C. (2003). Using the triangle inequality to accelerate k-means. Proceedings of the Twentieth International Conference on Machine Learning, 147–153. https://dl.acm.org/doi/10.5555/3041838.3041857
* @see Hamerly, G. (2010). Making k-means even faster. Proceedings of the 2010 SIAM International Conference on Data Mining, 130–140. https://doi.org/10.1137/1.9781611972801.12
* @see Dhillon, I. S., & Modha, D. S. (2001). Concept decompositions for large sparse text data using clustering. Machine Learning, 42(1), 143–175. https://doi.org/10.1023/A:1007612920971 (spherical k-means)
* @see https://github.com/scikit-learn/scikit-learn/blob/1.7.2/sklearn/cluster/_kmeans.py (convergence, empty clusters)
*/
var KMeans = class extends Clustering {
	/** @type {"lloyd" | "elkan" | "hamerly"} */
	algorithm;
	/** @type {number} */
	maxIterations;
	/** @type {number} */
	tolerance;
	/** @type {import("./clustering.js").EmptyClusters} */
	emptyClusters;
	/** @type {boolean} */
	spherical;
	/** @type {CentroidIndex | undefined} */
	index;
	#sums = /* @__PURE__ */ new Float64Array(0);
	#shifts = /* @__PURE__ */ new Float64Array(0);
	#normalized = /* @__PURE__ */ new Float64Array(0);
	#upper = /* @__PURE__ */ new Float64Array(0);
	#lower = /* @__PURE__ */ new Float64Array(0);
	#halfDistances = /* @__PURE__ */ new Float64Array(0);
	#nearestHalf = /* @__PURE__ */ new Float64Array(0);
	#position = /* @__PURE__ */ new Float64Array(0);
	/** @type {number[]} */
	#nearest = [];
	/** @type {import("./clustering.js").Points} */
	#points = [];
	/** @type {import("./clustering.js").Weights | undefined} */
	#weights;
	/**
	* @param {import("./clustering.js").ClusteringOptions &
	*   import("./clustering.js").InitializedOptions &
	*   KMeansOptions} [options]
	*/
	constructor({ algorithm = "hamerly", maxIterations = 300, tolerance = 1e-4, emptyClusters = "farthest", spherical = false, index, ...options } = {}) {
		super({
			...options,
			distance: spherical ? cosine : squaredEuclidean
		});
		this.algorithm = algorithm;
		this.maxIterations = maxIterations;
		this.tolerance = tolerance;
		this.emptyClusters = emptyClusters;
		this.spherical = spherical;
		this.index = index;
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {import("./clustering.js").FitOptions} [options]
	* @returns {this}
	*/
	fit(points, { weights, centroids } = {}) {
		this._prepare(points);
		const { k, dimension, count, algorithm } = this;
		this.#sums = resize(this.#sums, k * dimension);
		this.#shifts = resize(this.#shifts, k);
		this.#position = resize(this.#position, dimension);
		if (this.spherical) {
			this.#normalized = resize(this.#normalized, count * dimension);
			this.#normalized.set(points);
			normalize(this.#normalized, count, dimension);
			points = this.#normalized;
		}
		this.#points = points;
		this.#weights = weights;
		this._initCentroids(points, {
			weights,
			centroids
		}, squaredEuclidean);
		if (this.spherical) normalize(this.centroids, k, dimension);
		this.labels.fill(-1);
		if (algorithm !== "lloyd") {
			this.#halfDistances = resize(this.#halfDistances, k * k);
			this.#nearestHalf = resize(this.#nearestHalf, k);
			this.#upper = resize(this.#upper, count);
			this.#lower = resize(this.#lower, algorithm === "elkan" ? count * k : count);
			this.#updateCentroidDistances();
			if (algorithm === "elkan") this.#initElkan();
			else this.#initHamerly();
		}
		this._iterate(this.maxIterations, scaledTolerance(points, count, dimension, this.tolerance), (accumulate) => this.#assign(accumulate), () => this.#update());
		this.cost = this._tally(points, weights);
		return this;
	}
	#assign(accumulate) {
		if (accumulate) {
			this.#sums.fill(0);
			this.sizes.fill(0);
		}
		if (this.algorithm === "elkan") return this.#assignElkan(accumulate);
		if (this.algorithm === "hamerly") return this.#assignHamerly(accumulate);
		return this.#assignLloyd(accumulate);
	}
	#accumulate(i, label) {
		const { dimension } = this;
		const points = this.#points;
		const sums = this.#sums;
		const w = weightOf(this.#weights, i);
		this.sizes[label] += w;
		for (let a = 0; a < dimension; a++) sums[label * dimension + a] += w * points[i * dimension + a];
	}
	#assignLloyd(accumulate) {
		const { count, labels, centroids, index } = this;
		index?.build(centroids);
		let changed = false;
		for (let i = 0; i < count; i++) {
			const label = this.#nearestLloyd(i);
			if (labels[i] !== label) {
				labels[i] = label;
				changed = true;
			}
			if (accumulate) this.#accumulate(i, label);
		}
		return changed;
	}
	#nearestLloyd(i) {
		const { k, dimension, centroids, index } = this;
		const points = this.#points;
		const offset = i * dimension;
		let label = 0;
		let min = Infinity;
		if (index) {
			const position = this.#position;
			for (let a = 0; a < dimension; a++) position[a] = points[offset + a];
			index.queryNearest(position, 1, Infinity, this.#nearest);
			label = this.#nearest[0];
			min = squaredEuclidean(points, offset, centroids, label * dimension, dimension);
		} else for (let c = 0; c < k; c++) {
			const d = squaredEuclidean(points, offset, centroids, c * dimension, dimension);
			if (d < min) {
				min = d;
				label = c;
			}
		}
		this._distances[i] = min;
		return label;
	}
	#updateCentroidDistances() {
		const { k, dimension, centroids } = this;
		const half = this.#halfDistances;
		const nearestHalf = this.#nearestHalf;
		for (let c = 0; c < k; c++) {
			half[c * k + c] = 0;
			for (let j = c + 1; j < k; j++) {
				const d = euclidean(centroids, c * dimension, centroids, j * dimension, dimension) / 2;
				half[c * k + j] = d;
				half[j * k + c] = d;
			}
		}
		for (let c = 0; c < k; c++) {
			let min = Infinity;
			for (let j = 0; j < k; j++) if (j !== c && half[c * k + j] < min) min = half[c * k + j];
			nearestHalf[c] = min;
		}
	}
	#initElkan() {
		const { k, dimension, count, centroids, labels } = this;
		const points = this.#points;
		const upper = this.#upper;
		const lower = this.#lower;
		const half = this.#halfDistances;
		lower.fill(0);
		for (let i = 0; i < count; i++) {
			const offset = i * dimension;
			let label = 0;
			let min = euclidean(points, offset, centroids, 0, dimension);
			lower[i * k] = min;
			for (let j = 1; j < k; j++) if (min > half[label * k + j]) {
				const d = euclidean(points, offset, centroids, j * dimension, dimension);
				lower[i * k + j] = d;
				if (d < min) {
					min = d;
					label = j;
				}
			}
			labels[i] = label;
			upper[i] = min;
		}
	}
	#assignElkan(accumulate) {
		const { k, dimension, count, centroids, labels } = this;
		const points = this.#points;
		const upperBounds = this.#upper;
		const lower = this.#lower;
		const half = this.#halfDistances;
		let changed = false;
		for (let i = 0; i < count; i++) {
			const offset = i * dimension;
			const previous = labels[i];
			let label = previous;
			let upper = upperBounds[i];
			let tight = false;
			if (upper > this.#nearestHalf[label]) for (let j = 0; j < k; j++) {
				if (j === label || upper <= lower[i * k + j] || upper <= half[label * k + j]) continue;
				if (!tight) {
					upper = euclidean(points, offset, centroids, label * dimension, dimension);
					lower[i * k + label] = upper;
					tight = true;
					if (upper <= lower[i * k + j] || upper <= half[label * k + j]) continue;
				}
				const d = euclidean(points, offset, centroids, j * dimension, dimension);
				lower[i * k + j] = d;
				if (d < upper) {
					label = j;
					upper = d;
				}
			}
			if (label !== previous) {
				labels[i] = label;
				changed = true;
			}
			upperBounds[i] = upper;
			if (accumulate) this.#accumulate(i, label);
		}
		return changed;
	}
	#initHamerly() {
		const { count, labels } = this;
		for (let i = 0; i < count; i++) labels[i] = this.#nearestTwo(i);
	}
	#nearestTwo(i) {
		const { k, dimension, centroids } = this;
		const points = this.#points;
		let label = 0;
		let first = Infinity;
		let second = Infinity;
		for (let c = 0; c < k; c++) {
			const d = euclidean(points, i * dimension, centroids, c * dimension, dimension);
			if (d < first) {
				second = first;
				first = d;
				label = c;
			} else if (d < second) second = d;
		}
		this.#upper[i] = first;
		this.#lower[i] = second;
		return label;
	}
	#assignHamerly(accumulate) {
		const { dimension, count, centroids, labels } = this;
		const points = this.#points;
		const upper = this.#upper;
		const lower = this.#lower;
		let changed = false;
		for (let i = 0; i < count; i++) {
			let label = labels[i];
			const bound = Math.max(this.#nearestHalf[label], lower[i]);
			if (upper[i] > bound) {
				upper[i] = euclidean(points, i * dimension, centroids, label * dimension, dimension);
				if (upper[i] > bound) label = this.#nearestTwo(i);
			}
			if (label !== labels[i]) {
				labels[i] = label;
				changed = true;
			}
			if (accumulate) this.#accumulate(i, label);
		}
		return changed;
	}
	#move = (i, cluster) => {
		const { dimension } = this;
		const points = this.#points;
		const sums = this.#sums;
		const previous = this.labels[i];
		const w = weightOf(this.#weights, i);
		this.sizes[previous] -= w;
		this.sizes[cluster] = w;
		for (let a = 0; a < dimension; a++) {
			sums[previous * dimension + a] -= w * points[i * dimension + a];
			sums[cluster * dimension + a] = w * points[i * dimension + a];
		}
	};
	#update() {
		const { k, dimension, centroids, sizes, algorithm } = this;
		const sums = this.#sums;
		const shifts = this.#shifts;
		if (this.emptyClusters === "farthest" && sizes.includes(0)) this.#relocateEmptyClusters();
		let shiftTotal = 0;
		for (let c = 0; c < k; c++) {
			shifts[c] = 0;
			if (sizes[c] <= 0) continue;
			const offset = c * dimension;
			for (let a = 0; a < dimension; a++) sums[offset + a] /= sizes[c];
			if (this.spherical) normalize(sums.subarray(offset, offset + dimension), 1, dimension);
			shifts[c] = euclidean(centroids, offset, sums, offset, dimension);
			shiftTotal += shifts[c] ** 2;
			for (let a = 0; a < dimension; a++) centroids[offset + a] = sums[offset + a];
		}
		if (algorithm === "elkan") this.#updateElkanBounds();
		else if (algorithm === "hamerly") this.#updateHamerlyBounds();
		return shiftTotal;
	}
	#relocateEmptyClusters() {
		const { dimension, count, centroids, labels, algorithm } = this;
		const distances = this._distances;
		if (algorithm !== "lloyd") for (let i = 0; i < count; i++) distances[i] = squaredEuclidean(this.#points, i * dimension, centroids, labels[i] * dimension, dimension);
		relocateEmptyClusters(this.sizes, distances, count, this.#move);
	}
	#updateElkanBounds() {
		const { k, count, labels } = this;
		const shifts = this.#shifts;
		const lower = this.#lower;
		for (let i = 0; i < count; i++) {
			this.#upper[i] += shifts[labels[i]];
			for (let j = 0; j < k; j++) lower[i * k + j] = Math.max(0, lower[i * k + j] - shifts[j]);
		}
		this.#updateCentroidDistances();
	}
	#updateHamerlyBounds() {
		const { k, count, labels } = this;
		const shifts = this.#shifts;
		let farthest = 0;
		let second = 0;
		for (let c = 1; c < k; c++) if (shifts[c] > shifts[farthest]) {
			second = farthest;
			farthest = c;
		} else if (second === farthest || shifts[c] > shifts[second]) second = c;
		for (let i = 0; i < count; i++) {
			const label = labels[i];
			this.#upper[i] += shifts[label];
			this.#lower[i] -= shifts[label === farthest ? second : farthest];
		}
		this.#updateCentroidDistances();
	}
};

/** @module miniBatchKMeans */
/**
* @typedef {object} MiniBatchKMeansOptions
* @property {number} [batchSize=1024] Points sampled, with replacement, per
*   batch. scikit-learn's default.
* @property {number} [maxIterations=100] Passes over the points: at most
*   `maxIterations * count / batchSize` batches. scikit-learn's default.
* @property {number} [maxNoImprovement=10] Stop after this many batches without
*   improving the smoothed batch cost. scikit-learn's default. 0 disables it.
* @property {number} [initSize] Points sampled, with replacement, to initialize
*   the centroids on. Defaults to `3 * batchSize`, or `3 * k` when that is
*   under `k`, as in scikit-learn: on all points, the initialization costs at
*   least O(k n).
* @property {number} [tolerance=0] Stop when the sum of squared centroid shifts
*   of a batch falls under `tolerance` times the mean variance of the axes. 0
*   disables it, as scikit-learn's default: a single batch shift is noisy.
*/
/**
* Mini-batch k-means clustering: k-means updated from small random batches,
* each centroid moving towards its points with a decreasing learning rate.
*
* Orders of magnitude faster than k-means on large inputs, for a slightly
* higher cost.
*
* @augments {Clustering}
* @see Sculley, D. (2010). Web-scale k-means clustering. Proceedings of the 19th International Conference on World Wide Web, 1177–1178. https://doi.org/10.1145/1772690.1772862
* @see https://github.com/scikit-learn/scikit-learn/blob/1.7.2/sklearn/cluster/_kmeans.py (passes, early stopping, initialization subset)
*/
var MiniBatchKMeans = class extends Clustering {
	/** @type {number} */
	batchSize;
	/** @type {number} */
	maxIterations;
	/** @type {number} */
	maxNoImprovement;
	/** @type {number | undefined} */
	initSize;
	/** @type {number} */
	tolerance;
	/**
	* Batches processed by the last fit. `iterations` counts passes over the
	* points.
	*
	* @type {number}
	*/
	steps = 0;
	#counts = /* @__PURE__ */ new Float64Array(0);
	#batch = /* @__PURE__ */ new Uint32Array(0);
	#batchLabels = /* @__PURE__ */ new Int32Array(0);
	#previous = /* @__PURE__ */ new Float64Array(0);
	#nearestDistance = /* @__PURE__ */ new Float64Array(1);
	#initMembers = /* @__PURE__ */ new Uint32Array(0);
	#initPoints = /* @__PURE__ */ new Float64Array(0);
	#initWeights = /* @__PURE__ */ new Float64Array(0);
	/**
	* @param {import("./clustering.js").ClusteringOptions &
	*   import("./clustering.js").InitializedOptions &
	*   MiniBatchKMeansOptions} [options]
	*/
	constructor({ batchSize = 1024, maxIterations = 100, maxNoImprovement = 10, initSize, tolerance = 0, ...options } = {}) {
		super({
			...options,
			distance: squaredEuclidean
		});
		this.batchSize = batchSize;
		this.maxIterations = maxIterations;
		this.maxNoImprovement = maxNoImprovement;
		this.initSize = initSize;
		this.tolerance = tolerance;
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {import("./clustering.js").FitOptions} [options]
	* @returns {this}
	*/
	fit(points, { weights, centroids } = {}) {
		this._prepare(points);
		const { k, dimension, count } = this;
		const batchSize = Math.min(this.batchSize, count);
		const maxSteps = Math.floor(this.maxIterations * count / batchSize);
		this.#counts = resize(this.#counts, k);
		this.#batch = resize(this.#batch, batchSize);
		this.#batchLabels = resize(this.#batchLabels, batchSize);
		this.#previous = resize(this.#previous, k * dimension);
		this.#initCentroids(points, weights, centroids);
		const tolerance = scaledTolerance(points, count, dimension, this.tolerance);
		const alpha = Math.min(2 * batchSize / (count + 1), 1);
		let smoothedCost = 0;
		let bestCost = Infinity;
		let noImprovement = 0;
		this.#counts.fill(0);
		let step = 0;
		while (step < maxSteps) {
			this.#previous.set(this.centroids);
			const cost = this.#assignBatch(points, weights, batchSize);
			this.#updateBatch(points, weights, batchSize);
			step++;
			if (tolerance && this.#batchShift() <= tolerance) {
				this.converged = true;
				break;
			}
			if (step === 1) continue;
			smoothedCost = step === 2 ? cost : smoothedCost * (1 - alpha) + cost * alpha;
			if (smoothedCost < bestCost) {
				bestCost = smoothedCost;
				noImprovement = 0;
			} else if (this.maxNoImprovement && ++noImprovement >= this.maxNoImprovement) {
				this.converged = true;
				break;
			}
		}
		this.steps = step;
		this.iterations = Math.ceil(step * batchSize / count);
		this.assign(points, this.labels);
		this.cost = this._tally(points, weights);
		return this;
	}
	#initCentroids(points, weights, centroids) {
		const { k, dimension, count, random } = this;
		let size = this.initSize ?? 3 * this.batchSize;
		if (this.initSize === void 0 && size < k) size = 3 * k;
		if (size < k) throw new RangeError(`initSize must be at least k (${k}).`);
		if (centroids || size >= count) {
			this._initCentroids(points, {
				weights,
				centroids
			}, squaredEuclidean);
			return;
		}
		const members = this.#initMembers = resize(this.#initMembers, size);
		for (let s = 0; s < size; s++) members[s] = Math.floor(random() * count);
		this.#initPoints = resize(this.#initPoints, size * dimension);
		const subset = gather(points, members, size, dimension, this.#initPoints);
		let subsetWeights;
		if (weights) {
			subsetWeights = this.#initWeights = resize(this.#initWeights, size);
			for (let s = 0; s < size; s++) subsetWeights[s] = weights[members[s]];
		}
		const indices = this._indices;
		this._initIndices(subset, indices, {
			weights: subsetWeights,
			distance: squaredEuclidean
		});
		for (let c = 0; c < k; c++) indices[c] = members[indices[c]];
		this._setCentroids(points, indices);
	}
	#assignBatch(points, weights, batchSize) {
		const { k, dimension, count, random, centroids } = this;
		const batch = this.#batch;
		const batchLabels = this.#batchLabels;
		const nearestDistance = this.#nearestDistance;
		let cost = 0;
		for (let b = 0; b < batchSize; b++) {
			batch[b] = Math.floor(random() * count);
			batchLabels[b] = nearestCentroid(points, batch[b] * dimension, centroids, k, dimension, squaredEuclidean, nearestDistance);
			cost += weightOf(weights, batch[b]) * nearestDistance[0];
		}
		return cost;
	}
	#updateBatch(points, weights, batchSize) {
		const { dimension, centroids } = this;
		const counts = this.#counts;
		for (let b = 0; b < batchSize; b++) {
			const i = this.#batch[b];
			const c = this.#batchLabels[b];
			const w = weightOf(weights, i);
			if (w <= 0) continue;
			counts[c] += w;
			const rate = w / counts[c];
			for (let a = 0; a < dimension; a++) centroids[c * dimension + a] += rate * (points[i * dimension + a] - centroids[c * dimension + a]);
		}
	}
	#batchShift() {
		const { k, dimension, centroids } = this;
		let shift = 0;
		for (let c = 0; c < k; c++) shift += squaredEuclidean(this.#previous, c * dimension, centroids, c * dimension, dimension);
		return shift;
	}
};

/** @module bisectingKMeans */
/**
* @typedef {object} BisectingKMeansOptions
* @property {"cost" | "size"} [strategy="cost"] Split the cluster of highest
*   cost or of largest size. scikit-learn's default.
* @property {number} [trials=1] Bisections tried per split, keeping the one of
*   lowest cost. scikit-learn's default.
* @property {number} [maxIterations=300] Iterations limit of each bisection.
*   See `KMeans`.
* @property {number} [tolerance=1e-4] Tolerance of each bisection. See
*   `KMeans`.
*/
/**
* @typedef {object} BisectingKMeansFitOptions
* @property {import("./clustering.js").Weights} [weights] Weight of each point.
*   All 1 when omitted.
*/
/**
* Bisecting k-means clustering: start from one cluster and split one cluster in
* two with k-means until there are `k`.
*
* Deterministic cluster hierarchy, less sensitive to initialization and faster
* than k-means with many clusters. Splits aren't refined afterwards: pass
* `centroids` to `KMeans` for that.
*
* Stops early with clusters of size 0 when points hold fewer than `k` distinct
* values.
*
* @augments {Clustering}
* @see Steinbach, M., Karypis, G., & Kumar, V. (2000). A comparison of document clustering techniques. KDD Workshop on Text Mining.
*/
var BisectingKMeans = class extends Clustering {
	/** @type {"cost" | "size"} */
	strategy;
	/** @type {number} */
	trials;
	#kMeans;
	#costs = /* @__PURE__ */ new Float64Array(0);
	#subset = /* @__PURE__ */ new Float64Array(0);
	#subsetWeights = /* @__PURE__ */ new Float64Array(0);
	#members = /* @__PURE__ */ new Uint32Array(0);
	#bestLabels = /* @__PURE__ */ new Int32Array(0);
	#bestCentroids = /* @__PURE__ */ new Float64Array(0);
	/**
	* @param {import("./clustering.js").ClusteringOptions &
	*   import("./clustering.js").InitializedOptions &
	*   BisectingKMeansOptions} [options]
	*/
	constructor({ strategy = "cost", trials = 1, maxIterations = 300, tolerance = 1e-4, ...options } = {}) {
		super({
			...options,
			distance: squaredEuclidean
		});
		this.strategy = strategy;
		this.trials = trials;
		this.#kMeans = new KMeans({
			...options,
			k: 2,
			maxIterations,
			tolerance
		});
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {BisectingKMeansFitOptions} [options]
	* @returns {this}
	*/
	fit(points, { weights } = {}) {
		this._prepare(points);
		const { k, dimension, count, labels, centroids, sizes } = this;
		const kMeans = this.#kMeans;
		kMeans.dimension = dimension;
		kMeans.random = this.random;
		kMeans.init = this.init;
		const costs = this.#costs = resize(this.#costs, k);
		this.#subset = resize(this.#subset, count * dimension);
		this.#subsetWeights = resize(this.#subsetWeights, count);
		this.#members = resize(this.#members, count);
		this.#bestLabels = resize(this.#bestLabels, count);
		this.#bestCentroids = resize(this.#bestCentroids, 2 * dimension);
		labels.fill(0);
		centroids.fill(0);
		sizes.fill(0);
		costs.fill(0);
		for (let i = 0; i < count; i++) {
			const w = weightOf(weights, i);
			sizes[0] += w;
			for (let a = 0; a < dimension; a++) centroids[a] += w * points[i * dimension + a];
		}
		for (let a = 0; a < dimension; a++) centroids[a] /= sizes[0];
		costs[0] = this._tally(points, weights);
		let clusters = 1;
		for (; clusters < k; clusters++) {
			const target = this.#selectCluster(clusters);
			if (target === -1) break;
			this.#bisect(points, weights, target, clusters);
		}
		for (let c = clusters; c < k; c++) centroids.copyWithin(c * dimension, 0, dimension);
		this.cost = this._tally(points, weights);
		this.converged = true;
		return this;
	}
	#selectCluster(clusters) {
		const costs = this.#costs;
		const values = this.strategy === "size" ? this.sizes : costs;
		let target = -1;
		for (let c = 0; c < clusters; c++) {
			if (costs[c] <= 0) continue;
			if (target === -1 || values[c] > values[target]) target = c;
		}
		return target;
	}
	#bisect(points, weights, target, added) {
		const { dimension, count, labels, centroids, sizes } = this;
		const kMeans = this.#kMeans;
		const subset = this.#subset;
		const subsetWeights = this.#subsetWeights;
		const members = this.#members;
		const bestLabels = this.#bestLabels;
		const bestCentroids = this.#bestCentroids;
		let size = 0;
		for (let i = 0; i < count; i++) {
			if (labels[i] !== target) continue;
			members[size] = i;
			subsetWeights[size++] = weightOf(weights, i);
		}
		gather(points, members, size, dimension, subset);
		let bestCost = Infinity;
		for (let trial = 0; trial < this.trials; trial++) {
			kMeans.fit(subset.subarray(0, size * dimension), { weights: weights ? subsetWeights.subarray(0, size) : void 0 });
			this.iterations += kMeans.iterations;
			if (kMeans.cost < bestCost) {
				bestCost = kMeans.cost;
				bestLabels.set(kMeans.labels);
				bestCentroids.set(kMeans.centroids);
			}
		}
		const costs = this.#costs;
		costs[target] = costs[added] = 0;
		sizes[target] = sizes[added] = 0;
		centroids.set(bestCentroids.subarray(0, dimension), target * dimension);
		centroids.set(bestCentroids.subarray(dimension), added * dimension);
		for (let s = 0; s < size; s++) {
			const cluster = bestLabels[s] ? added : target;
			const i = members[s];
			labels[i] = cluster;
			sizes[cluster] += subsetWeights[s];
			costs[cluster] += subsetWeights[s] * squaredEuclidean(points, i * dimension, centroids, cluster * dimension, dimension);
		}
	}
};

/** @module kMedians */
/**
* @typedef {object} KMediansOptions
* @property {number} [maxIterations=300] As `KMeans`.
* @property {number} [tolerance=0] Stop when the sum of squared centroid shifts
*   falls under `tolerance` times the mean variance of the axes. 0 runs until
*   no point changes cluster: medians move between point components, without
*   the tail of vanishing shifts of means.
* @property {import("./clustering.js").EmptyClusters} [emptyClusters="farthest"]
*/
/**
* K-medians clustering: minimize the sum of Manhattan distances of the points
* to their cluster median, taken on each axis.
*
* Less sensitive to outliers than k-means.
*
* @augments {Clustering}
* @see Jain, A. K., & Dubes, R. C. (1988). Algorithms for clustering data, §3.3. Prentice Hall.
* @see Bradley, P. S., Mangasarian, O. L., & Street, W. N. (1997). Clustering via concave minimization. Advances in Neural Information Processing Systems 9, 368–374.
*/
var KMedians = class extends Clustering {
	/** @type {number} */
	maxIterations;
	/** @type {number} */
	tolerance;
	/** @type {import("./clustering.js").EmptyClusters} */
	emptyClusters;
	#order = /* @__PURE__ */ new Uint32Array(0);
	#offsets = /* @__PURE__ */ new Uint32Array(0);
	/** @type {import("./clustering.js").Weights | undefined} */
	#weights;
	/**
	* @param {import("./clustering.js").ClusteringOptions &
	*   import("./clustering.js").InitializedOptions &
	*   KMediansOptions} [options]
	*/
	constructor({ maxIterations = 300, tolerance = 0, emptyClusters = "farthest", ...options } = {}) {
		super({
			...options,
			distance: manhattan
		});
		this.maxIterations = maxIterations;
		this.tolerance = tolerance;
		this.emptyClusters = emptyClusters;
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {import("./clustering.js").FitOptions} [options]
	* @returns {this}
	*/
	fit(points, { weights, centroids } = {}) {
		this._prepare(points);
		const { k, dimension, count } = this;
		this.#order = resize(this.#order, count);
		this.#offsets = resize(this.#offsets, k + 1);
		this.#weights = weights;
		this._initCentroids(points, {
			weights,
			centroids
		}, manhattan);
		this.labels.fill(-1);
		this._iterate(this.maxIterations, scaledTolerance(points, count, dimension, this.tolerance), () => this.#assign(points), () => {
			if (this.emptyClusters === "farthest" && this.sizes.includes(0)) relocateEmptyClusters(this.sizes, this._distances, count, this.#move);
			return this.#update(points);
		});
		this.cost = this._tally(points, weights);
		return this;
	}
	#assign(points) {
		const { k, dimension, count, centroids, labels, sizes } = this;
		const distances = this._distances;
		sizes.fill(0);
		let changed = false;
		for (let i = 0; i < count; i++) {
			let label = 0;
			let min = Infinity;
			for (let c = 0; c < k; c++) {
				const d = manhattan(points, i * dimension, centroids, c * dimension, dimension);
				if (d < min) {
					min = d;
					label = c;
				}
			}
			if (labels[i] !== label) {
				labels[i] = label;
				changed = true;
			}
			distances[i] = min;
			sizes[label] += weightOf(this.#weights, i);
		}
		return changed;
	}
	#move = (i, cluster) => {
		const w = weightOf(this.#weights, i);
		this.sizes[this.labels[i]] -= w;
		this.sizes[cluster] = w;
		this.labels[i] = cluster;
	};
	#update(points) {
		const { k, dimension, count, centroids, labels, sizes } = this;
		const order = this.#order;
		const offsets = this.#offsets;
		offsets.fill(0);
		for (let i = 0; i < count; i++) offsets[labels[i] + 1]++;
		for (let c = 0; c < k; c++) offsets[c + 1] += offsets[c];
		for (let i = 0; i < count; i++) order[offsets[labels[i]]++] = i;
		for (let c = k; c > 0; c--) offsets[c] = offsets[c - 1];
		offsets[0] = 0;
		let shiftTotal = 0;
		for (let c = 0; c < k; c++) {
			if (sizes[c] <= 0) continue;
			const members = order.subarray(offsets[c], offsets[c + 1]);
			let shift = 0;
			for (let a = 0; a < dimension; a++) {
				const median = this.#median(points, members, a, sizes[c]);
				shift += (median - centroids[c * dimension + a]) ** 2;
				centroids[c * dimension + a] = median;
			}
			shiftTotal += shift;
		}
		return shiftTotal;
	}
	#median(points, members, axis, total) {
		const { dimension } = this;
		const value = (i) => points[i * dimension + axis];
		members.sort((i, j) => value(i) - value(j) || i - j);
		const half = total / 2;
		let cumulative = 0;
		for (let m = 0; m < members.length; m++) {
			cumulative += weightOf(this.#weights, members[m]);
			if (cumulative > half) return value(members[m]);
			if (cumulative === half) return (value(members[m]) + value(members[m + 1] ?? members[m])) / 2;
		}
		return value(members.at(-1));
	}
};

/** @module kMedoids */
/**
* @typedef {object} KMedoidsOptions
* @property {"fasterpam" | "pam" | "alternate"} [algorithm="fasterpam"]
*   FasterPAM eagerly swaps medoids, as good as PAM in O(n²) per iteration. PAM
*   makes the best swap per iteration, in O(k n²). Alternate updates medoids
*   within fixed clusters, like k-means: faster but worse.
* @property {import("./init.js").Init} [init=build] Medoids initialization when
*   `fit` isn't given medoids. Reads the dissimilarity matrix with
*   `init.build`.
* @property {import("./distance.js").Distance} [distance=euclidean] Any
*   dissimilarity, not necessarily a metric.
* @property {number} [maxIterations=100] The kmedoids package's default, also
*   bounding the swaps of `"pam"` and the partition updates of `"alternate"`.
*/
/**
* @typedef {object} KMedoidsFitOptions
* @property {ArrayLike<number>} [medoids] Initial medoid point indices. Skips
*   `init`.
* @property {Float64Array} [dissimilarities] Precomputed `count * count`
*   dissimilarity matrix, row-major. Skips `distance`.
*/
/**
* K-medoids clustering: minimize the sum of distances of the points to their
* cluster medoid, a point of the cluster.
*
* Works with any dissimilarity and returns actual points. Stores a `count *
* count` dissimilarity matrix: suited to a few thousand points.
*
* Point weights aren't supported.
*
* @augments {Clustering}
* @see Kaufman, L., & Rousseeuw, P. J. (1990). Partitioning around medoids (program PAM). In Finding groups in data: an introduction to cluster analysis, 68–125. Wiley. https://doi.org/10.1002/9780470316801.ch2
* @see Schubert, E., & Rousseeuw, P. J. (2021). Fast and eager k-medoids clustering: O(k) runtime improvement of the PAM, CLARA, and CLARANS algorithms. Information Systems, 101, 101804. https://doi.org/10.1016/j.is.2021.101804
* @see Park, H.-S., & Jun, C.-H. (2009). A simple and fast algorithm for K-medoids clustering. Expert Systems with Applications, 36(2), 3336–3341. https://doi.org/10.1016/j.eswa.2008.01.039 (alternate)
* @see https://github.com/kno10/rust-kmedoids (original implementation)
*/
var KMedoids = class extends Clustering {
	/** @type {"fasterpam" | "pam" | "alternate"} */
	algorithm;
	/** @type {number} */
	maxIterations;
	/**
	* Medoid point indices of the last fit.
	*
	* @type {Uint32Array}
	*/
	medoids = /* @__PURE__ */ new Uint32Array(0);
	/**
	* Medoid swaps of the last fit.
	*
	* @type {number}
	*/
	swaps = 0;
	#matrix = /* @__PURE__ */ new Float64Array(0);
	/** @type {Float64Array} */
	#dissimilarities = this.#matrix;
	#count = 0;
	#nearest = /* @__PURE__ */ new Int32Array(0);
	#nearestDistance = /* @__PURE__ */ new Float64Array(0);
	#second = /* @__PURE__ */ new Int32Array(0);
	#secondDistance = /* @__PURE__ */ new Float64Array(0);
	#removalLoss = /* @__PURE__ */ new Float64Array(0);
	#swapLoss = /* @__PURE__ */ new Float64Array(0);
	/** @param {import("./clustering.js").ClusteringOptions & KMedoidsOptions} [options] */
	constructor({ algorithm = "fasterpam", init = build, distance = euclidean, maxIterations = 100, ...options } = {}) {
		super({
			...options,
			init,
			distance
		});
		this.algorithm = algorithm;
		this.maxIterations = maxIterations;
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {KMedoidsFitOptions} [options]
	* @returns {this}
	*/
	fit(points, { medoids, dissimilarities } = {}) {
		this._prepare(points);
		const { k, count } = this;
		this.#count = count;
		this.medoids = resize(this.medoids, k);
		this.#nearest = resize(this.#nearest, count);
		this.#nearestDistance = resize(this.#nearestDistance, count);
		this.#second = resize(this.#second, count);
		this.#secondDistance = resize(this.#secondDistance, count);
		this.#removalLoss = resize(this.#removalLoss, k);
		this.#swapLoss = resize(this.#swapLoss, k);
		this.swaps = 0;
		if (dissimilarities) {
			if (dissimilarities.length !== count * count) throw new RangeError(`dissimilarities must have ${count * count} elements.`);
			this.#dissimilarities = dissimilarities;
		} else {
			this.#dissimilarities = this.#matrix = resize(this.#matrix, count * count);
			this.#computeDissimilarities(points);
		}
		if (medoids) this.medoids.set(medoids);
		else this._initIndices(points, this.medoids, {
			distance: this.distance,
			dissimilarities: this.#dissimilarities
		});
		let loss;
		if (k === 1) {
			this.labels.fill(0);
			this.swaps = Number(this.#chooseMedoidWithinPartition(0));
			this.iterations = 1;
			this.converged = true;
		} else if (this.algorithm === "alternate") loss = this.#alternate();
		else {
			loss = this.#initialAssignment();
			loss = this.algorithm === "pam" ? this.#pamSwap(loss) : this.#fasterPam(loss);
			this.labels.set(this.#nearest);
		}
		this._setCentroids(points, this.medoids);
		this.cost = loss ?? this.#lossOf();
		this._tally(points);
		return this;
	}
	#get(i, j) {
		return this.#dissimilarities[i * this.#count + j];
	}
	#computeDissimilarities(points) {
		const { count, dimension, distance } = this;
		const matrix = this.#matrix;
		for (let i = 0; i < count; i++) {
			matrix[i * count + i] = 0;
			for (let j = i + 1; j < count; j++) {
				const d = distance(points, i * dimension, points, j * dimension, dimension);
				matrix[i * count + j] = d;
				matrix[j * count + i] = d;
			}
		}
	}
	#lossOf() {
		let loss = 0;
		for (let i = 0; i < this.count; i++) loss += this.#get(i, this.medoids[this.labels[i]]);
		return loss;
	}
	#initialAssignment() {
		const { k, count, medoids } = this;
		const nearest = this.#nearest;
		const nearestDistance = this.#nearestDistance;
		const second = this.#second;
		const secondDistance = this.#secondDistance;
		let loss = 0;
		for (let i = 0; i < count; i++) {
			nearest[i] = 0;
			nearestDistance[i] = this.#get(i, medoids[0]);
			second[i] = -1;
			secondDistance[i] = 0;
			for (let m = 1; m < k; m++) {
				const d = this.#get(i, medoids[m]);
				if (d < nearestDistance[i] || i === medoids[m]) {
					second[i] = nearest[i];
					secondDistance[i] = nearestDistance[i];
					nearest[i] = m;
					nearestDistance[i] = d;
				} else if (second[i] === -1 || d < secondDistance[i]) {
					second[i] = m;
					secondDistance[i] = d;
				}
			}
			loss += nearestDistance[i];
		}
		return loss;
	}
	#updateRemovalLoss() {
		const removalLoss = this.#removalLoss;
		removalLoss.fill(0);
		for (let i = 0; i < this.count; i++) removalLoss[this.#nearest[i]] += this.#secondDistance[i] - this.#nearestDistance[i];
	}
	#findBestSwap(j) {
		const ploss = this.#swapLoss;
		const nearest = this.#nearest;
		const nearestDistance = this.#nearestDistance;
		const secondDistance = this.#secondDistance;
		ploss.set(this.#removalLoss);
		let shared = 0;
		for (let o = 0; o < this.count; o++) {
			const doj = this.#get(o, j);
			if (doj < nearestDistance[o]) {
				shared += doj - nearestDistance[o];
				ploss[nearest[o]] += nearestDistance[o] - secondDistance[o];
			} else if (doj < secondDistance[o]) ploss[nearest[o]] += doj - secondDistance[o];
		}
		let best = 0;
		for (let m = 1; m < this.k; m++) if (ploss[m] < ploss[best]) best = m;
		return {
			change: ploss[best] + shared,
			medoid: best
		};
	}
	#fasterPam(loss) {
		const { count, medoids } = this;
		let lastSwap = count;
		let iteration = 0;
		this.#updateRemovalLoss();
		while (iteration < this.maxIterations) {
			iteration++;
			const swapsBefore = this.swaps;
			const lastLoss = loss;
			for (let j = 0; j < count; j++) {
				if (j === lastSwap) break;
				if (j === medoids[this.#nearest[j]]) continue;
				const { change, medoid } = this.#findBestSwap(j);
				if (change >= 0) continue;
				this.swaps++;
				lastSwap = j;
				loss = this.#doSwap(medoid, j);
				this.#updateRemovalLoss();
			}
			if (this.swaps === swapsBefore || loss >= lastLoss) {
				this.converged = true;
				break;
			}
		}
		this.iterations = iteration;
		return loss;
	}
	#pamSwap(loss) {
		const { k, count, medoids } = this;
		let iteration = 0;
		while (iteration < this.maxIterations) {
			iteration++;
			let bestChange = 0;
			let bestMedoid = k;
			let bestPoint = -1;
			for (let j = 0; j < count; j++) {
				if (j === medoids[this.#nearest[j]]) continue;
				const { change, medoid } = this.#findBestSwapPam(j);
				if (change >= bestChange) continue;
				bestChange = change;
				bestMedoid = medoid;
				bestPoint = j;
			}
			if (bestChange >= 0) {
				this.converged = true;
				break;
			}
			this.swaps++;
			const newLoss = this.#doSwap(bestMedoid, bestPoint);
			if (newLoss >= loss) {
				this.converged = true;
				break;
			}
			loss = newLoss;
		}
		this.iterations = iteration;
		return loss;
	}
	#findBestSwapPam(j) {
		const nearest = this.#nearest;
		const nearestDistance = this.#nearestDistance;
		const secondDistance = this.#secondDistance;
		let bestChange = 0;
		let bestMedoid = -1;
		for (let m = 0; m < this.k; m++) {
			let change = -nearestDistance[j];
			for (let o = 0; o < this.count; o++) {
				if (o === j) continue;
				const doj = this.#get(o, j);
				if (nearest[o] === m) change += Math.min(doj, secondDistance[o]) - nearestDistance[o];
				else if (doj < nearestDistance[o]) change += doj - nearestDistance[o];
			}
			if (change < bestChange) {
				bestChange = change;
				bestMedoid = m;
			}
		}
		return {
			change: bestChange,
			medoid: bestMedoid
		};
	}
	#doSwap(b, j) {
		const nearest = this.#nearest;
		const nearestDistance = this.#nearestDistance;
		const second = this.#second;
		const secondDistance = this.#secondDistance;
		this.medoids[b] = j;
		let loss = 0;
		for (let o = 0; o < this.count; o++) {
			if (o === j) {
				if (nearest[o] !== b) {
					second[o] = nearest[o];
					secondDistance[o] = nearestDistance[o];
				}
				nearest[o] = b;
				nearestDistance[o] = 0;
				continue;
			}
			const doj = this.#get(o, j);
			if (nearest[o] === b) {
				if (doj < secondDistance[o]) nearestDistance[o] = doj;
				else {
					nearest[o] = second[o];
					nearestDistance[o] = secondDistance[o];
					this.#updateSecondNearest(o, b, doj);
				}
			} else if (doj < nearestDistance[o]) {
				second[o] = nearest[o];
				secondDistance[o] = nearestDistance[o];
				nearest[o] = b;
				nearestDistance[o] = doj;
			} else if (doj < secondDistance[o]) {
				second[o] = b;
				secondDistance[o] = doj;
			} else if (second[o] === b) this.#updateSecondNearest(o, b, doj);
			loss += nearestDistance[o];
		}
		return loss;
	}
	#updateSecondNearest(o, b, doj) {
		let index = b;
		let min = doj;
		for (let m = 0; m < this.k; m++) {
			if (m === this.#nearest[o] || m === b) continue;
			const d = this.#get(o, this.medoids[m]);
			if (d < min) {
				index = m;
				min = d;
			}
		}
		this.#second[o] = index;
		this.#secondDistance[o] = min;
	}
	#alternate() {
		let loss = this.#assignNearest();
		let iteration = 0;
		while (iteration < this.maxIterations) {
			iteration++;
			let changed = false;
			for (let m = 0; m < this.k; m++) changed = this.#chooseMedoidWithinPartition(m) || changed;
			if (!changed) {
				this.converged = true;
				break;
			}
			loss = this.#assignNearest();
		}
		this.iterations = iteration;
		return loss;
	}
	#assignNearest() {
		const { k, count, medoids, labels } = this;
		let loss = 0;
		for (let i = 0; i < count; i++) {
			let label = 0;
			let min = this.#get(i, medoids[0]);
			for (let m = 1; m < k; m++) {
				const d = this.#get(i, medoids[m]);
				if (d < min || i === medoids[m]) {
					label = m;
					min = d;
				}
			}
			labels[i] = label;
			loss += min;
		}
		return loss;
	}
	#chooseMedoidWithinPartition(m) {
		const { count, labels, medoids } = this;
		const first = medoids[m];
		let best = first;
		let bestSum = 0;
		for (let i = 0; i < count; i++) if (i !== first && labels[i] === m) bestSum += this.#get(first, i);
		for (let j = 0; j < count; j++) {
			if (j === first || labels[j] !== m) continue;
			let sum = 0;
			for (let i = 0; i < count; i++) if (i !== j && labels[i] === m) sum += this.#get(j, i);
			if (sum < bestSum) {
				best = j;
				bestSum = sum;
			}
		}
		medoids[m] = best;
		return best !== first;
	}
};

/** @module kCenter */
/**
* @typedef {object} KCenterOptions
* @property {import("./distance.js").Distance} [distance=euclidean] A metric:
*   the 2-approximation relies on the triangle inequality.
*/
/**
* @typedef {object} KCenterFitOptions
* @property {number} [first] Index of the first center. Random when omitted.
*/
/**
* K-center clustering: minimize the largest distance of a point to its center,
* a point of the input, by farthest-first traversal.
*
* Within twice the optimal radius, in O(k n). Covers outliers rather than dense
* regions: suited to coverage, sampling and spreading colors apart. Point
* weights don't change the radius and aren't supported.
*
* @augments {Clustering}
* @see Gonzalez, T. F. (1985). Clustering to minimize the maximum intercluster distance. Theoretical Computer Science, 38, 293–306. https://doi.org/10.1016/0304-3975(85)90224-5
* @see Hochbaum, D. S., & Shmoys, D. B. (1985). A best possible heuristic for the k-center problem. Mathematics of Operations Research, 10(2), 180–184. https://doi.org/10.1287/moor.10.2.180 (2 is the best ratio unless P = NP)
*/
var KCenter = class extends Clustering {
	/**
	* Center point indices of the last fit.
	*
	* @type {Uint32Array}
	*/
	centers = /* @__PURE__ */ new Uint32Array(0);
	/** @param {import("./clustering.js").ClusteringOptions & KCenterOptions} [options] */
	constructor({ distance = euclidean, ...options } = {}) {
		super({
			...options,
			distance
		});
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {KCenterFitOptions} [options]
	* @returns {this}
	*/
	fit(points, { first } = {}) {
		this._prepare(points);
		const { k, dimension, count, random, distance, labels } = this;
		const distances = this._distances;
		this.centers = resize(this.centers, k);
		farthestFirst(points, k, {
			dimension,
			random,
			distance,
			first,
			indices: this.centers,
			distances,
			labels
		});
		this._setCentroids(points, this.centers);
		this._tally(points);
		this.cost = 0;
		for (let i = 0; i < count; i++) this.cost = Math.max(this.cost, distances[i]);
		this.iterations = k;
		this.converged = true;
		return this;
	}
};

/** @module fuzzyCMeans */
/**
* @typedef {object} FuzzyCMeansOptions
* @property {number} [fuzziness=2] Exponent m above 1 weighting the
*   memberships: higher blends clusters more. The usual choice, middle of the
*   [1.5, 2.5] range of Pal and Bezdek (1995).
* @property {number} [maxIterations=150] The fuzzy-c-means package's default.
* @property {number} [tolerance=1e-5] Stop when the Frobenius norm of the
*   memberships change falls under it, as in scikit-fuzzy. The fuzzy-c-means
*   package's default.
*/
/**
* Fuzzy c-means clustering: each point belongs to every cluster with a
* membership between 0 and 1, minimizing the sum of squared distances weighted
* by the memberships raised to `fuzziness`.
*
* Suited to overlapping clusters and soft boundaries, like color gradients.
* `labels` hold the cluster of highest membership.
*
* @augments {Clustering}
* @see Dunn, J. C. (1973). A fuzzy relative of the ISODATA process and its use in detecting compact well-separated clusters. Journal of Cybernetics, 3(3), 32–57. https://doi.org/10.1080/01969727308546046
* @see Bezdek, J. C. (1981). Pattern recognition with fuzzy objective function algorithms. Plenum Press. https://doi.org/10.1007/978-1-4757-0450-1
* @see Bezdek, J. C., Ehrlich, R., & Full, W. (1984). FCM: the fuzzy c-means clustering algorithm. Computers & Geosciences, 10(2–3), 191–203. https://doi.org/10.1016/0098-3004(84)90020-7
* @see Pal, N. R., & Bezdek, J. C. (1995). On cluster validity for the fuzzy c-means model. IEEE Transactions on Fuzzy Systems, 3(3), 370–379. https://doi.org/10.1109/91.413225 (fuzziness)
* @see https://github.com/scikit-fuzzy/scikit-fuzzy/blob/v0.5.0/skfuzzy/cluster/_cmeans.py (convergence, distances floor)
* @see https://github.com/omadson/fuzzy-c-means (defaults)
*/
var FuzzyCMeans = class extends Clustering {
	/** @type {number} */
	fuzziness;
	/** @type {number} */
	maxIterations;
	/** @type {number} */
	tolerance;
	/**
	* Membership of each point in each cluster of the last fit, `count * k`
	* values. Each point's memberships sum to 1.
	*
	* @type {Float64Array}
	*/
	memberships = /* @__PURE__ */ new Float64Array(0);
	#previous = /* @__PURE__ */ new Float64Array(0);
	#row = /* @__PURE__ */ new Float64Array(0);
	/**
	* @param {import("./clustering.js").ClusteringOptions &
	*   import("./clustering.js").InitializedOptions &
	*   FuzzyCMeansOptions} [options]
	*/
	constructor({ fuzziness = 2, maxIterations = 150, tolerance = 1e-5, ...options } = {}) {
		super({
			...options,
			distance: squaredEuclidean
		});
		this.fuzziness = fuzziness;
		this.maxIterations = maxIterations;
		this.tolerance = tolerance;
	}
	/**
	* @param {import("./clustering.js").Points} points Flat array of point
	*   components, `dimension` per point.
	* @param {import("./clustering.js").FitOptions} [options]
	* @returns {this}
	*/
	fit(points, { weights, centroids } = {}) {
		if (Number.isNaN(this.fuzziness) || this.fuzziness <= 1) throw new RangeError("fuzziness must be greater than 1.");
		this._prepare(points);
		const { k, count } = this;
		this.memberships = resize(this.memberships, count * k);
		this.#previous = resize(this.#previous, count * k);
		this.#row = resize(this.#row, k);
		this._initCentroids(points, {
			weights,
			centroids
		}, squaredEuclidean);
		this.#updateMemberships(points);
		for (let i = 0; i < this.maxIterations; i++) {
			this.#previous.set(this.memberships);
			this.#updateCentroids(points, weights);
			this.#updateMemberships(points);
			this.iterations = i + 1;
			let change = 0;
			for (let j = 0; j < count * k; j++) change += (this.memberships[j] - this.#previous[j]) ** 2;
			if (Math.sqrt(change) < this.tolerance) {
				this.converged = true;
				break;
			}
		}
		this.#labelByMembership();
		this._tally(points, weights);
		this.cost = this.#objective(points, weights);
		return this;
	}
	#updateCentroids(points, weights) {
		const { k, dimension, count, centroids, memberships, fuzziness } = this;
		const totals = this.#row;
		centroids.fill(0);
		totals.fill(0);
		for (let i = 0; i < count; i++) {
			const w = weightOf(weights, i);
			for (let c = 0; c < k; c++) {
				const u = w * Math.max(memberships[i * k + c], Number.EPSILON) ** fuzziness;
				totals[c] += u;
				for (let a = 0; a < dimension; a++) centroids[c * dimension + a] += u * points[i * dimension + a];
			}
		}
		for (let c = 0; c < k; c++) for (let a = 0; a < dimension; a++) centroids[c * dimension + a] /= totals[c];
	}
	#updateMemberships(points) {
		const { k, dimension, count, centroids, memberships, fuzziness } = this;
		const row = this.#row;
		const exponent = -2 / (fuzziness - 1);
		for (let i = 0; i < count; i++) {
			let min = Infinity;
			for (let c = 0; c < k; c++) {
				row[c] = Math.max(euclidean(points, i * dimension, centroids, c * dimension, dimension), Number.EPSILON);
				min = Math.min(min, row[c]);
			}
			let sum = 0;
			for (let c = 0; c < k; c++) {
				row[c] = (row[c] / min) ** exponent;
				sum += row[c];
			}
			for (let c = 0; c < k; c++) memberships[i * k + c] = row[c] / sum;
		}
	}
	#labelByMembership() {
		const { k, count, memberships, labels } = this;
		for (let i = 0; i < count; i++) {
			let label = 0;
			for (let c = 1; c < k; c++) if (memberships[i * k + c] > memberships[i * k + label]) label = c;
			labels[i] = label;
		}
	}
	#objective(points, weights) {
		const { k, dimension, count, centroids, memberships, fuzziness } = this;
		let sum = 0;
		for (let i = 0; i < count; i++) {
			const w = weightOf(weights, i);
			for (let c = 0; c < k; c++) sum += w * memberships[i * k + c] ** fuzziness * squaredEuclidean(points, i * dimension, centroids, c * dimension, dimension);
		}
		return sum;
	}
};

/** @module metrics */
var metrics_exports = /* @__PURE__ */ __exportAll({
	calinskiHarabasz: () => calinskiHarabasz,
	daviesBouldin: () => daviesBouldin,
	inertia: () => inertia,
	silhouette: () => silhouette
});
/**
* @typedef {object} MetricOptions
* @property {number} [dimension=3] Number of components per point.
*/
/**
* @typedef {object} InertiaOptions
* @property {ArrayLike<number>} [weights] Weight of each point. All 1 when
*   omitted.
*/
/**
* @typedef {object} SilhouetteOptions
* @property {import("./distance.js").Distance} [distance=euclidean]
* @property {Float64Array} [out] Receives the coefficient of each point.
*/
const clusterCount = (labels) => {
	let max = -1;
	for (let i = 0; i < labels.length; i++) max = Math.max(max, labels[i]);
	return max + 1;
};
function clusterMeans(points, labels, dimension) {
	const k = clusterCount(labels);
	const sizes = new Float64Array(k);
	const means = new Float64Array(k * dimension);
	for (let i = 0; i < labels.length; i++) {
		sizes[labels[i]]++;
		for (let a = 0; a < dimension; a++) means[labels[i] * dimension + a] += points[i * dimension + a];
	}
	for (let c = 0; c < k; c++) for (let a = 0; a < dimension; a++) means[c * dimension + a] /= sizes[c];
	return {
		k,
		sizes,
		means
	};
}
function pointSilhouette(sums, sizes, own) {
	if (sizes[own] <= 1) return 0;
	const a = sums[own] / (sizes[own] - 1);
	let b = Infinity;
	for (let c = 0; c < sizes.length; c++) if (c !== own && sizes[c]) b = Math.min(b, sums[c] / sizes[c]);
	return b === Infinity ? 0 : (b - a) / Math.max(a, b) || 0;
}
/**
* Weighted sum of squared distances of the points to their centroid: the
* k-means objective.
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {ArrayLike<number>} centroids Flat array of centroid components.
* @param {ArrayLike<number>} labels Cluster of each point.
* @param {MetricOptions & InertiaOptions} [options]
* @returns {number}
*/
function inertia(points, centroids, labels, { dimension = 3, weights } = {}) {
	let sum = 0;
	for (let i = 0; i < labels.length; i++) sum += weightOf(weights, i) * squaredEuclidean(points, i * dimension, centroids, labels[i] * dimension, dimension);
	return sum;
}
/**
* Mean silhouette coefficient, between -1 and 1: how much closer each point is
* to its own cluster than to the nearest other one. Higher is better. O(n²).
*
* Points alone in their cluster score 0.
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {ArrayLike<number>} labels Cluster of each point.
* @param {MetricOptions & SilhouetteOptions} [options]
* @returns {number}
* @see Rousseeuw, P. J. (1987). Silhouettes: a graphical aid to the interpretation and validation of cluster analysis. Journal of Computational and Applied Mathematics, 20, 53–65. https://doi.org/10.1016/0377-0427(87)90125-7
*/
function silhouette(points, labels, { dimension = 3, distance = euclidean, out } = {}) {
	const count = labels.length;
	const k = clusterCount(labels);
	const sizes = new Float64Array(k);
	for (let i = 0; i < count; i++) sizes[labels[i]]++;
	const sums = new Float64Array(k);
	let total = 0;
	for (let i = 0; i < count; i++) {
		sums.fill(0);
		for (let j = 0; j < count; j++) if (j !== i) sums[labels[j]] += distance(points, i * dimension, points, j * dimension, dimension);
		const score = pointSilhouette(sums, sizes, labels[i]);
		if (out) out[i] = score;
		total += score;
	}
	return total / count;
}
/**
* Davies–Bouldin index: mean similarity of each cluster with its most similar
* one, comparing their spread to their distance. Lower is better, 0 at best.
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {ArrayLike<number>} labels Cluster of each point.
* @param {MetricOptions} [options]
* @returns {number}
* @see Davies, D. L., & Bouldin, D. W. (1979). A cluster separation measure. IEEE Transactions on Pattern Analysis and Machine Intelligence, PAMI-1(2), 224–227. https://doi.org/10.1109/TPAMI.1979.4766909
*/
function daviesBouldin(points, labels, { dimension = 3 } = {}) {
	const { k, sizes, means } = clusterMeans(points, labels, dimension);
	const spreads = new Float64Array(k);
	for (let i = 0; i < labels.length; i++) spreads[labels[i]] += euclidean(points, i * dimension, means, labels[i] * dimension, dimension);
	let total = 0;
	let clusters = 0;
	for (let c = 0; c < k; c++) {
		if (!sizes[c]) continue;
		spreads[c] /= sizes[c];
	}
	for (let c = 0; c < k; c++) {
		if (!sizes[c]) continue;
		clusters++;
		let max = 0;
		for (let j = 0; j < k; j++) {
			if (j === c || !sizes[j]) continue;
			const d = euclidean(means, c * dimension, means, j * dimension, dimension);
			if (d) max = Math.max(max, (spreads[c] + spreads[j]) / d);
		}
		total += max;
	}
	return total / clusters;
}
/**
* Calinski–Harabasz index (variance ratio criterion): dispersion between
* clusters over dispersion within clusters, scaled by their degrees of freedom.
* Higher is better.
*
* @param {ArrayLike<number>} points Flat array of point components.
* @param {ArrayLike<number>} labels Cluster of each point.
* @param {MetricOptions} [options]
* @returns {number}
* @see Caliński, T., & Harabasz, J. (1974). A dendrite method for cluster analysis. Communications in Statistics, 3(1), 1–27. https://doi.org/10.1080/03610927408827101
*/
function calinskiHarabasz(points, labels, { dimension = 3 } = {}) {
	const count = labels.length;
	const { k, sizes, means } = clusterMeans(points, labels, dimension);
	const mean = new Float64Array(dimension);
	for (let i = 0; i < count; i++) for (let a = 0; a < dimension; a++) mean[a] += points[i * dimension + a] / count;
	let between = 0;
	let within = 0;
	let clusters = 0;
	for (let c = 0; c < k; c++) {
		if (!sizes[c]) continue;
		clusters++;
		between += sizes[c] * squaredEuclidean(means, c * dimension, mean, 0, dimension);
	}
	for (let i = 0; i < count; i++) within += squaredEuclidean(points, i * dimension, means, labels[i] * dimension, dimension);
	return within ? between * (count - clusters) / (within * (clusters - 1)) : 1;
}

export { BisectingKMeans, Clustering, FuzzyCMeans, KCenter, KMeans, KMedians, KMedoids, MiniBatchKMeans, distance_exports as distance, init_exports as init, metrics_exports as metrics, utils_exports as utils };