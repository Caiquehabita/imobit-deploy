/**
 * Auction Engine - E-Leilao.pt Style Real Estate Auction System
 * Handles auction creation, bidding, countdown timers, and bid management
 */

import { storage } from "./storage";
import type { Property, Bid, InsertBid } from "@shared/schema";

export interface Auction {
  id: string;
  propertyId: string;
  property?: Property;
  startPrice: number;
  currentPrice: number;
  minimumIncrement: number;
  startDate: Date;
  endDate: Date;
  status: "scheduled" | "active" | "ended" | "cancelled";
  totalBids: number;
  highestBidder?: {
    name: string;
    leadId?: string;
    email?: string;
  };
  bids: AuctionBid[];
  createdAt: Date;
}

export interface AuctionBid {
  id: string;
  auctionId: string;
  amount: number;
  bidderName: string;
  bidderEmail?: string;
  leadId?: string;
  timestamp: Date;
  isWinning: boolean;
}

export interface CountdownInfo {
  auctionId: string;
  propertyId: string;
  propertyTitle: string;
  timeRemaining: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    totalSeconds: number;
  };
  currentPrice: number;
  totalBids: number;
  status: "scheduled" | "active" | "ending_soon" | "ended";
  endsAt: Date;
}

export interface PlaceBidResult {
  success: boolean;
  message: string;
  bid?: AuctionBid;
  newPrice?: number;
  isHighestBidder?: boolean;
  outbidAmount?: number;
}

export interface AuctionStats {
  totalAuctions: number;
  activeAuctions: number;
  completedAuctions: number;
  totalBidsPlaced: number;
  totalRevenue: number;
  averageBidsPerAuction: number;
  highestBid: number;
  recentActivity: {
    type: string;
    auctionId: string;
    amount?: number;
    timestamp: Date;
  }[];
}

class AuctionEngine {
  private auctions: Map<string, Auction> = new Map();
  private countdownIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    this.loadAuctionsFromDatabase();
    this.startCountdownManager();
  }

  /**
   * Load existing auctions from database on startup
   */
  private async loadAuctionsFromDatabase(): Promise<void> {
    try {
      const auctionProperties = await storage.getAuctions();

      for (const property of auctionProperties) {
        if (property.isAuction && property.auctionEndDate) {
          const bids = await storage.getBidsByProperty(property.id);

          const auction: Auction = {
            id: `auction_${property.id}`,
            propertyId: property.id,
            property,
            startPrice: property.auctionStartPrice || property.price,
            currentPrice: this.calculateCurrentPrice(
              bids,
              property.auctionStartPrice || property.price
            ),
            minimumIncrement: this.calculateMinimumIncrement(
              property.auctionStartPrice || property.price
            ),
            startDate: property.createdAt || new Date(),
            endDate: new Date(property.auctionEndDate),
            status: this.determineAuctionStatus(
              new Date(property.auctionEndDate)
            ),
            totalBids: bids.length,
            highestBidder: this.getHighestBidder(bids),
            bids: bids.map((b: Bid) => ({
              id: b.id,
              auctionId: `auction_${property.id}`,
              amount: b.bidAmount,
              bidderName: b.name || "Anonymous",
              timestamp: b.createdAt || new Date(),
              isWinning: false,
            })),
            createdAt: property.createdAt || new Date(),
          };

          // Mark highest bid as winning
          if (auction.bids.length > 0) {
            const highestBid = auction.bids.reduce((prev, curr) =>
              curr.amount > prev.amount ? curr : prev
            );
            highestBid.isWinning = true;
          }

          this.auctions.set(auction.id, auction);
        }
      }

      console.log(`✅ Loaded ${this.auctions.size} auctions from database`);
    } catch (error) {
      console.error("Error loading auctions:", error);
    }
  }

  /**
   * Calculate current highest price from bids
   */
  private calculateCurrentPrice(bids: Bid[], startPrice: number): number {
    if (bids.length === 0) return startPrice;
    return Math.max(...bids.map((b) => b.bidAmount));
  }

  /**
   * Calculate minimum bid increment based on price range
   */
  private calculateMinimumIncrement(price: number): number {
    if (price < 50000) return 500;
    if (price < 100000) return 1000;
    if (price < 250000) return 2500;
    if (price < 500000) return 5000;
    return 10000;
  }

  /**
   * Determine auction status based on end date
   */
  private determineAuctionStatus(
    endDate: Date
  ): "scheduled" | "active" | "ended" | "cancelled" {
    const now = new Date();
    if (endDate <= now) return "ended";
    return "active";
  }

  /**
   * Get highest bidder info from bids
   */
  private getHighestBidder(
    bids: Bid[]
  ): { name: string; leadId?: string } | undefined {
    if (bids.length === 0) return undefined;
    const highest = bids.reduce((prev, curr) =>
      curr.bidAmount > prev.bidAmount ? curr : prev
    );
    return {
      name: highest.name || "Anonymous",
    };
  }

  /**
   * Start countdown manager to update auction statuses
   */
  private startCountdownManager(): void {
    setInterval(() => {
      const now = new Date();

      Array.from(this.auctions.entries()).forEach(([id, auction]) => {
        if (auction.status === "active" && auction.endDate <= now) {
          auction.status = "ended";
          this.handleAuctionEnd(auction);
        }
      });
    }, 1000);
  }

  /**
   * Handle auction end - notify winner, update property
   */
  private async handleAuctionEnd(auction: Auction): Promise<void> {
    console.log(
      `Auction ${auction.id} ended. Winner: ${auction.highestBidder?.name || "No bids"}`
    );

    // Update property status if there was a winner
    if (auction.highestBidder && auction.property) {
      try {
        await storage.updateProperty(auction.propertyId, {
          status: "sold",
          price: auction.currentPrice,
        });
      } catch (error) {
        console.error("Failed to update property after auction:", error);
      }
    }
  }

  /**
   * Create a new auction for a property
   */
  async createAuction(
    propertyId: string,
    startPrice: number,
    durationMinutes: number = 1440
  ): Promise<Auction> {
    const property = await storage.getProperty(propertyId);

    if (!property) {
      throw new Error(`Property ${propertyId} not found`);
    }

    const now = new Date();
    const endDate = new Date(now.getTime() + durationMinutes * 60 * 1000);

    // Update property to auction mode
    await storage.updateProperty(propertyId, {
      isAuction: true,
      auctionStartPrice: startPrice,
      auctionEndDate: endDate,
      status: "available",
    });

    const auctionId = `auction_${propertyId}`;

    const auction: Auction = {
      id: auctionId,
      propertyId,
      property,
      startPrice,
      currentPrice: startPrice,
      minimumIncrement: this.calculateMinimumIncrement(startPrice),
      startDate: now,
      endDate,
      status: "active",
      totalBids: 0,
      bids: [],
      createdAt: now,
    };

    this.auctions.set(auctionId, auction);

    console.log(
      `✅ Auction created for property ${propertyId}: Starts at €${startPrice}, ends ${endDate.toISOString()}`
    );

    return auction;
  }

  /**
   * Place a bid on an auction
   */
  async placeBid(
    auctionId: string,
    bidAmount: number,
    leadId?: string,
    bidderName?: string,
    bidderEmail?: string
  ): Promise<PlaceBidResult> {
    const auction = this.auctions.get(auctionId);

    if (!auction) {
      return {
        success: false,
        message: "Leilao nao encontrado",
      };
    }

    if (auction.status !== "active") {
      return {
        success: false,
        message:
          auction.status === "ended"
            ? "Este leilao ja terminou"
            : "Este leilao ainda nao esta ativo",
      };
    }

    // Check minimum bid
    const minimumBid = auction.currentPrice + auction.minimumIncrement;
    if (bidAmount < minimumBid) {
      return {
        success: false,
        message: `Licitacao minima: €${minimumBid.toLocaleString()}. Incremento minimo: €${auction.minimumIncrement.toLocaleString()}`,
        outbidAmount: minimumBid - bidAmount,
      };
    }

    // Create bid in database
    const bidData: InsertBid = {
      propertyId: auction.propertyId,
      phone: bidderEmail || "not-provided",
      name: bidderName || "Anonymous",
      bidAmount,
      status: "active",
    };

    const savedBid = await storage.createBid(bidData);

    // Create auction bid record
    const auctionBid: AuctionBid = {
      id: savedBid.id,
      auctionId,
      amount: bidAmount,
      bidderName: bidderName || "Anonymous",
      bidderEmail,
      leadId,
      timestamp: new Date(),
      isWinning: true,
    };

    // Mark previous highest as not winning
    for (const bid of auction.bids) {
      bid.isWinning = false;
    }

    // Add new bid
    auction.bids.push(auctionBid);
    auction.totalBids++;
    auction.currentPrice = bidAmount;
    auction.highestBidder = {
      name: bidderName || "Anonymous",
      leadId,
      email: bidderEmail,
    };

    // Extend auction if bid placed in last 5 minutes (anti-sniping)
    const timeRemaining = auction.endDate.getTime() - Date.now();
    if (timeRemaining < 5 * 60 * 1000) {
      auction.endDate = new Date(Date.now() + 5 * 60 * 1000);

      // Update property end date
      await storage.updateProperty(auction.propertyId, {
        auctionEndDate: auction.endDate,
      });

      console.log(
        `Anti-sniping: Extended auction ${auctionId} by 5 minutes`
      );
    }

    console.log(
      `Bid placed: €${bidAmount.toLocaleString()} by ${bidderName} on ${auctionId}`
    );

    return {
      success: true,
      message: `Licitacao de €${bidAmount.toLocaleString()} aceita! Voce e o maior licitante.`,
      bid: auctionBid,
      newPrice: bidAmount,
      isHighestBidder: true,
    };
  }

  /**
   * Get auction details with full information
   */
  async getAuctionDetails(auctionId: string): Promise<Auction | null> {
    const auction = this.auctions.get(auctionId);

    if (!auction) {
      // Try to find by property ID
      const propertyAuctionId = auctionId.startsWith("auction_")
        ? auctionId
        : `auction_${auctionId}`;
      return this.auctions.get(propertyAuctionId) || null;
    }

    // Refresh property data
    if (auction.property) {
      const freshProperty = await storage.getProperty(auction.propertyId);
      if (freshProperty) {
        auction.property = freshProperty;
      }
    }

    return auction;
  }

  /**
   * Get countdown timer information for an auction
   */
  getCountdown(auctionId: string): CountdownInfo | null {
    const auction = this.auctions.get(auctionId);

    if (!auction) {
      const propertyAuctionId = auctionId.startsWith("auction_")
        ? auctionId
        : `auction_${auctionId}`;
      const auctionByProperty = this.auctions.get(propertyAuctionId);
      if (!auctionByProperty) return null;
      return this.buildCountdownInfo(auctionByProperty);
    }

    return this.buildCountdownInfo(auction);
  }

  /**
   * Build countdown info object
   */
  private buildCountdownInfo(auction: Auction): CountdownInfo {
    const now = Date.now();
    const endTime = auction.endDate.getTime();
    const totalSeconds = Math.max(0, Math.floor((endTime - now) / 1000));

    const days = Math.floor(totalSeconds / (24 * 60 * 60));
    const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
    const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
    const seconds = totalSeconds % 60;

    let status: CountdownInfo["status"] = 
      auction.status === "cancelled" ? "ended" : auction.status;
    if (auction.status === "active" && totalSeconds < 5 * 60) {
      status = "ending_soon";
    }

    return {
      auctionId: auction.id,
      propertyId: auction.propertyId,
      propertyTitle: auction.property?.title || "Property",
      timeRemaining: {
        days,
        hours,
        minutes,
        seconds,
        totalSeconds,
      },
      currentPrice: auction.currentPrice,
      totalBids: auction.totalBids,
      status,
      endsAt: auction.endDate,
    };
  }

  /**
   * Get all active auctions
   */
  getActiveAuctions(): Auction[] {
    return Array.from(this.auctions.values()).filter(
      (a) => a.status === "active" || a.status === "scheduled"
    );
  }

  /**
   * Get all auctions (including ended)
   */
  getAllAuctions(): Auction[] {
    return Array.from(this.auctions.values());
  }

  /**
   * Get auction statistics
   */
  getAuctionStats(): AuctionStats {
    const allAuctions = Array.from(this.auctions.values());
    const activeAuctions = allAuctions.filter((a) => a.status === "active");
    const completedAuctions = allAuctions.filter((a) => a.status === "ended");

    const totalBids = allAuctions.reduce((sum, a) => sum + a.totalBids, 0);
    const totalRevenue = completedAuctions.reduce(
      (sum, a) => sum + (a.highestBidder ? a.currentPrice : 0),
      0
    );

    const allBids = allAuctions.flatMap((a) => a.bids);
    const highestBid =
      allBids.length > 0 ? Math.max(...allBids.map((b) => b.amount)) : 0;

    // Get recent activity
    const recentActivity = allBids
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 10)
      .map((b) => ({
        type: "bid",
        auctionId: b.auctionId,
        amount: b.amount,
        timestamp: b.timestamp,
      }));

    return {
      totalAuctions: allAuctions.length,
      activeAuctions: activeAuctions.length,
      completedAuctions: completedAuctions.length,
      totalBidsPlaced: totalBids,
      totalRevenue,
      averageBidsPerAuction:
        allAuctions.length > 0 ? totalBids / allAuctions.length : 0,
      highestBid,
      recentActivity,
    };
  }

  /**
   * Cancel an auction
   */
  async cancelAuction(auctionId: string): Promise<boolean> {
    const auction = this.auctions.get(auctionId);

    if (!auction) return false;

    auction.status = "cancelled";

    // Update property
    await storage.updateProperty(auction.propertyId, {
      isAuction: false,
      auctionEndDate: null,
    });

    console.log(`Auction ${auctionId} cancelled`);
    return true;
  }

  /**
   * Extend auction duration
   */
  async extendAuction(
    auctionId: string,
    additionalMinutes: number
  ): Promise<Auction | null> {
    const auction = this.auctions.get(auctionId);

    if (!auction || auction.status !== "active") return null;

    const newEndDate = new Date(
      auction.endDate.getTime() + additionalMinutes * 60 * 1000
    );
    auction.endDate = newEndDate;

    // Update property
    await storage.updateProperty(auction.propertyId, {
      auctionEndDate: newEndDate,
    });

    console.log(
      `Auction ${auctionId} extended by ${additionalMinutes} minutes`
    );
    return auction;
  }

  /**
   * Get bids for a specific auction
   */
  getAuctionBids(auctionId: string): AuctionBid[] {
    const auction = this.auctions.get(auctionId);
    if (!auction) return [];
    return auction.bids.sort((a, b) => b.amount - a.amount);
  }

  /**
   * Check if user is outbid
   */
  isUserOutbid(auctionId: string, leadId: string): boolean {
    const auction = this.auctions.get(auctionId);
    if (!auction || !auction.highestBidder) return false;
    return auction.highestBidder.leadId !== leadId;
  }
}

export const auctionEngine = new AuctionEngine();
