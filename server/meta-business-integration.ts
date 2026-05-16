/**
 * Meta Business Integration for Facebook and Instagram
 * Handles posting properties to social media platforms
 */

import type { Property } from "@shared/schema";

interface FacebookPage {
  id: string;
  name: string;
  accessToken: string;
}

interface InstagramBusiness {
  id: string;
  username: string;
  accessToken: string;
  pageId: string;
}

interface PostSchedule {
  id: string;
  propertyId: string;
  platform: "facebook" | "instagram" | "both";
  scheduledTime: Date;
  content: string;
  imageUrl: string;
  caption: string;
  status: "scheduled" | "published" | "failed";
}

class FacebookIntegration {
  private apiVersion = "v18.0";
  private graphApiUrl = "https://graph.facebook.com";
  private pageAccessToken: string =
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN || "";
  private pageId: string = process.env.FACEBOOK_PAGE_ID || "";

  async postProperty(property: Property, imageUrl: string): Promise<any> {
    try {
      const caption = this.generateCaption(property);
      const url = `${this.graphApiUrl}/${this.apiVersion}/${this.pageId}/feed`;

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: caption,
          link: `https://imobitc.com/property/${property.id}`,
          picture: imageUrl,
          access_token: this.pageAccessToken,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      console.log("Post publicado no Facebook:", data.id);
      return { success: true, postId: data.id };
    } catch (error) {
      console.error("Erro ao postar no Facebook:", error);
      return { success: false, error };
    }
  }

  async schedulePost(
    property: Property,
    imageUrl: string,
    scheduledTime: Date
  ): Promise<any> {
    try {
      const caption = this.generateCaption(property);
      const url = `${this.graphApiUrl}/${this.apiVersion}/${this.pageId}/feed`;

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: caption,
          link: `https://imobitc.com/property/${property.id}`,
          picture: imageUrl,
          scheduled_publish_time: Math.floor(scheduledTime.getTime() / 1000),
          published: false,
          access_token: this.pageAccessToken,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      console.log("Post agendado no Facebook:", data.id);
      return { success: true, postId: data.id };
    } catch (error) {
      console.error("Erro ao agendar post no Facebook:", error);
      return { success: false, error };
    }
  }

  private generateCaption(property: Property): string {
    return `${property.title}\n\n${property.location}\n${property.price} EUR\n${property.area}m2\n\nVer mais: https://imobitc.com\n\n#imovel #real_estate #imobitc #casas #portugal`;
  }
}

class InstagramIntegration {
  private apiVersion = "v18.0";
  private graphApiUrl = "https://graph.instagram.com";
  private businessAccountToken: string =
    process.env.INSTAGRAM_BUSINESS_TOKEN || "";
  private businessAccountId: string = process.env.INSTAGRAM_BUSINESS_ID || "";

  async postProperty(property: Property, imageUrl: string): Promise<any> {
    try {
      const url = `${this.graphApiUrl}/${this.apiVersion}/${this.businessAccountId}/media`;

      const uploadResponse = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: imageUrl,
          caption: this.generateCaption(property),
          access_token: this.businessAccountToken,
        }),
      });

      if (!uploadResponse.ok) {
        throw new Error(`HTTP ${uploadResponse.status}`);
      }

      const uploadData = await uploadResponse.json();
      const mediaId = uploadData.id;

      const publishResponse = await fetch(
        `${this.graphApiUrl}/${this.apiVersion}/${this.businessAccountId}/media_publish`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            creation_id: mediaId,
            access_token: this.businessAccountToken,
          }),
        }
      );

      if (!publishResponse.ok) {
        throw new Error(`HTTP ${publishResponse.status}`);
      }

      console.log("Post publicado no Instagram:", mediaId);
      return { success: true, postId: mediaId };
    } catch (error) {
      console.error("Erro ao postar no Instagram:", error);
      return { success: false, error };
    }
  }

  private generateCaption(property: Property): string {
    return `${property.title}\n${property.location}\n${property.price} EUR\n${property.area}m2\n\n#imovel #imobitc #imobiliario #casas`;
  }
}

class MetaBusinessIntegration {
  private facebook: FacebookIntegration;
  private instagram: InstagramIntegration;

  constructor() {
    this.facebook = new FacebookIntegration();
    this.instagram = new InstagramIntegration();
  }

  async publishToAll(property: Property, imageUrl: string): Promise<any> {
    const facebookResult = await this.facebook.postProperty(property, imageUrl);
    const instagramResult = await this.instagram.postProperty(
      property,
      imageUrl
    );
    return {
      facebook: facebookResult,
      instagram: instagramResult,
      timestamp: new Date(),
    };
  }

  async schedulePost(
    property: Property,
    imageUrl: string,
    scheduledTime: Date
  ): Promise<PostSchedule> {
    await this.facebook.schedulePost(property, imageUrl, scheduledTime);
    return {
      id: `post_${Date.now()}`,
      propertyId: property.id,
      platform: "both",
      scheduledTime,
      content: property.description || "",
      imageUrl,
      caption: `${property.title}`,
      status: "scheduled",
    };
  }
}

export const metaBusinessIntegration = new MetaBusinessIntegration();
export { FacebookIntegration, InstagramIntegration, MetaBusinessIntegration };
