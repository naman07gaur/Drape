export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      avatar_profiles: {
        Row: {
          chest: number | null;
          consent_version: string;
          consented_at: string;
          created_at: string;
          height: number | null;
          hips: number | null;
          inseam: number | null;
          measurement_unit: string;
          reference_asset_id: string | null;
          updated_at: string;
          user_id: string;
          waist: number | null;
        };
        ComputedFields: never;
        Insert: {
          chest?: number | null;
          consent_version: string;
          consented_at: string;
          created_at?: string;
          height?: number | null;
          hips?: number | null;
          inseam?: number | null;
          measurement_unit?: string;
          reference_asset_id?: string | null;
          updated_at?: string;
          user_id: string;
          waist?: number | null;
        };
        Update: {
          chest?: number | null;
          consent_version?: string;
          consented_at?: string;
          created_at?: string;
          height?: number | null;
          hips?: number | null;
          inseam?: number | null;
          measurement_unit?: string;
          reference_asset_id?: string | null;
          updated_at?: string;
          user_id?: string;
          waist?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "avatar_profiles_reference_asset_id_user_id_fkey";
            columns: ["reference_asset_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "media_assets";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      media_assets: {
        Row: {
          asset_type: string;
          created_at: string;
          deleted_at: string | null;
          height: number | null;
          id: string;
          mime_type: string | null;
          processing_status: string;
          size_bytes: number | null;
          storage_bucket: string;
          storage_path: string;
          thumb_path: string | null;
          user_id: string;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          asset_type: string;
          created_at?: string;
          deleted_at?: string | null;
          height?: number | null;
          id?: string;
          mime_type?: string | null;
          processing_status?: string;
          size_bytes?: number | null;
          storage_bucket?: string;
          storage_path: string;
          thumb_path?: string | null;
          user_id: string;
          width?: number | null;
        };
        Update: {
          asset_type?: string;
          created_at?: string;
          deleted_at?: string | null;
          height?: number | null;
          id?: string;
          mime_type?: string | null;
          processing_status?: string;
          size_bytes?: number | null;
          storage_bucket?: string;
          storage_path?: string;
          thumb_path?: string | null;
          user_id?: string;
          width?: number | null;
        };
        Relationships: [];
      };
      outfit_calendar_entries: {
        Row: {
          created_at: string;
          entry_date: string;
          id: string;
          is_demo: boolean;
          notes: string | null;
          occasion: string | null;
          outfit_id: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          entry_date: string;
          id?: string;
          is_demo?: boolean;
          notes?: string | null;
          occasion?: string | null;
          outfit_id: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          entry_date?: string;
          id?: string;
          is_demo?: boolean;
          notes?: string | null;
          occasion?: string | null;
          outfit_id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "outfit_calendar_entries_outfit_id_user_id_fkey";
            columns: ["outfit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "outfits";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      outfit_items: {
        Row: {
          created_at: string;
          id: string;
          outfit_id: string;
          position: number;
          slot: string;
          user_id: string;
          wardrobe_item_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          outfit_id: string;
          position?: number;
          slot: string;
          user_id: string;
          wardrobe_item_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          outfit_id?: string;
          position?: number;
          slot?: string;
          user_id?: string;
          wardrobe_item_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "outfit_items_outfit_id_user_id_fkey";
            columns: ["outfit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "outfits";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "outfit_items_wardrobe_item_id_user_id_fkey";
            columns: ["wardrobe_item_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wardrobe_items";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      outfits: {
        Row: {
          created_at: string;
          id: string;
          is_demo: boolean;
          is_favorite: boolean;
          name: string;
          notes: string | null;
          occasion: string | null;
          recommendation_key: string | null;
          season: string | null;
          source: string;
          status: string;
          style: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          is_favorite?: boolean;
          name: string;
          notes?: string | null;
          occasion?: string | null;
          recommendation_key?: string | null;
          season?: string | null;
          source?: string;
          status?: string;
          style?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          is_favorite?: boolean;
          name?: string;
          notes?: string | null;
          occasion?: string | null;
          recommendation_key?: string | null;
          season?: string | null;
          source?: string;
          status?: string;
          style?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          city: string | null;
          country_code: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          onboarding_completed_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          country_code?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          city?: string | null;
          country_code?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      recommendation_feedback: {
        Row: {
          action: string;
          created_at: string;
          id: string;
          item_ids: string[];
          reason_code: string | null;
          recommendation_key: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          id?: string;
          item_ids: string[];
          reason_code?: string | null;
          recommendation_key: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          id?: string;
          item_ids?: string[];
          reason_code?: string | null;
          recommendation_key?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          ai_consent_version: string | null;
          ai_consented_at: string | null;
          common_occasions: string[];
          created_at: string;
          preferred_colors: string[];
          preferred_styles: string[];
          temperature_preference: string | null;
          updated_at: string;
          user_id: string;
          weather_latitude: number | null;
          weather_location_name: string | null;
          weather_longitude: number | null;
          weather_timezone: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_consent_version?: string | null;
          ai_consented_at?: string | null;
          common_occasions?: string[];
          created_at?: string;
          preferred_colors?: string[];
          preferred_styles?: string[];
          temperature_preference?: string | null;
          updated_at?: string;
          user_id: string;
          weather_latitude?: number | null;
          weather_location_name?: string | null;
          weather_longitude?: number | null;
          weather_timezone?: string | null;
        };
        Update: {
          ai_consent_version?: string | null;
          ai_consented_at?: string | null;
          common_occasions?: string[];
          created_at?: string;
          preferred_colors?: string[];
          preferred_styles?: string[];
          temperature_preference?: string | null;
          updated_at?: string;
          user_id?: string;
          weather_latitude?: number | null;
          weather_location_name?: string | null;
          weather_longitude?: number | null;
          weather_timezone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      wardrobe_items: {
        Row: {
          brand: string | null;
          category: string;
          colors: string[];
          created_at: string;
          currency: string | null;
          id: string;
          is_demo: boolean;
          is_favorite: boolean;
          material: string | null;
          name: string;
          notes: string | null;
          occasions: string[];
          pattern: string | null;
          primary_image_asset_id: string | null;
          purchase_price: number | null;
          search_text: string | null;
          seasons: string[];
          status: string;
          style_tags: string[];
          subcategory: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          brand?: string | null;
          category: string;
          colors?: string[];
          created_at?: string;
          currency?: string | null;
          id?: string;
          is_demo?: boolean;
          is_favorite?: boolean;
          material?: string | null;
          name: string;
          notes?: string | null;
          occasions?: string[];
          pattern?: string | null;
          primary_image_asset_id?: string | null;
          purchase_price?: number | null;
          search_text?: never;
          seasons?: string[];
          status?: string;
          style_tags?: string[];
          subcategory?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          brand?: string | null;
          category?: string;
          colors?: string[];
          created_at?: string;
          currency?: string | null;
          id?: string;
          is_demo?: boolean;
          is_favorite?: boolean;
          material?: string | null;
          name?: string;
          notes?: string | null;
          occasions?: string[];
          pattern?: string | null;
          primary_image_asset_id?: string | null;
          purchase_price?: number | null;
          search_text?: never;
          seasons?: string[];
          status?: string;
          style_tags?: string[];
          subcategory?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wardrobe_items_primary_image_asset_id_user_id_fkey";
            columns: ["primary_image_asset_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "media_assets";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_valid_tag_array: { Args: { max_items: number; tags: string[] }; Returns: boolean };
      save_outfit: {
        Args: {
          p_items: Json;
          p_name: string;
          p_notes: string;
          p_occasion: string;
          p_outfit_id: string;
          p_recommendation_key?: string;
          p_season: string;
          p_source?: string;
          p_style: string;
        };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
