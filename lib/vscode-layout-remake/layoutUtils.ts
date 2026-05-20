export function clamp(v:number, min:number, max:number): number { 
    return Math.min(Math.max(v, min), max)

}

export function range(from: number, to: number): number[] {
    const result: number[] = []
    if (from <= to) {
        for (let i = from; i < to; i++) result.push(i)
    } else {
        for (let i = from; i > to; i--) result.push(i)
    }
    return result
}

export function pushToStart<T>(arr: T[], value: T): void {
    const idx = arr.indexOf(value)
    if (idx > 0) { arr.splice(idx, 1); arr.unshift(value) }
}

export function pushToEnd<T>(arr: T[], value: T): void {
    const idx = arr.indexOf(value)
    if (idx >= 0 && idx < arr.length - 1) { arr.splice(idx, 1); arr.push(value) }
}
