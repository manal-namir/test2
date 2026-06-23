export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          error_message: string | null
          id: string
          ip_address: string | null
          metadata: Json
          success: boolean
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json
          success?: boolean
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json
          success?: boolean
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      ads: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          image_url: string
          link_url: string | null
          sort_order: number
          starts_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          image_url: string
          link_url?: string | null
          sort_order?: number
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string
          link_url?: string | null
          sort_order?: number
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          client_email: string | null
          client_id: string
          client_name: string | null
          client_phone: string | null
          created_at: string
          currency: string
          duration_minutes: number
          event_date: string
          guest_count: number | null
          id: string
          message: string | null
          provider_id: string
          service_name: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["booking_status"]
          total_price: number
          updated_at: string
        }
        Insert: {
          client_email?: string | null
          client_id: string
          client_name?: string | null
          client_phone?: string | null
          created_at?: string
          currency?: string
          duration_minutes?: number
          event_date: string
          guest_count?: number | null
          id?: string
          message?: string | null
          provider_id: string
          service_name?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          total_price?: number
          updated_at?: string
        }
        Update: {
          client_email?: string | null
          client_id?: string
          client_name?: string | null
          client_phone?: string | null
          created_at?: string
          currency?: string
          duration_minutes?: number
          event_date?: string
          guest_count?: number | null
          id?: string
          message?: string | null
          provider_id?: string
          service_name?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          total_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          read: boolean
          sender_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          read?: boolean
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read?: boolean
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          booking_id: string | null
          client_id: string
          created_at: string
          id: string
          last_message_at: string
          provider_id: string | null
          recipient_id: string | null
          updated_at: string
        }
        Insert: {
          booking_id?: string | null
          client_id: string
          created_at?: string
          id?: string
          last_message_at?: string
          provider_id?: string | null
          recipient_id?: string | null
          updated_at?: string
        }
        Update: {
          booking_id?: string | null
          client_id?: string
          created_at?: string
          id?: string
          last_message_at?: string
          provider_id?: string | null
          recipient_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      event_agenda: {
        Row: {
          created_at: string
          description: string | null
          ends_at: string | null
          event_id: string
          id: string
          location: string | null
          sort_order: number
          speaker: string | null
          starts_at: string | null
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_id: string
          id?: string
          location?: string | null
          sort_order?: number
          speaker?: string | null
          starts_at?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_id?: string
          id?: string
          location?: string | null
          sort_order?: number
          speaker?: string | null
          starts_at?: string | null
          title?: string
        }
        Relationships: []
      }
      event_faq: {
        Row: {
          answer: string
          created_at: string
          event_id: string
          id: string
          question: string
          sort_order: number
        }
        Insert: {
          answer: string
          created_at?: string
          event_id: string
          id?: string
          question: string
          sort_order?: number
        }
        Update: {
          answer?: string
          created_at?: string
          event_id?: string
          id?: string
          question?: string
          sort_order?: number
        }
        Relationships: []
      }
      event_providers: {
        Row: {
          created_at: string
          event_id: string
          id: string
          notes: string | null
          position: number
          provider_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          notes?: string | null
          position?: number
          provider_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          notes?: string | null
          position?: number
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_providers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "party_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_providers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      event_speakers: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          event_id: string
          id: string
          kind: string
          name: string
          role: string | null
          social_links: Json
          sort_order: number
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          event_id: string
          id?: string
          kind?: string
          name: string
          role?: string | null
          social_links?: Json
          sort_order?: number
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          event_id?: string
          id?: string
          kind?: string
          name?: string
          role?: string | null
          social_links?: Json
          sort_order?: number
        }
        Relationships: []
      }
      event_sponsors: {
        Row: {
          created_at: string
          event_id: string
          id: string
          kind: string
          logo_url: string | null
          name: string
          sort_order: number
          tier: string | null
          website: string | null
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          kind?: string
          logo_url?: string | null
          name: string
          sort_order?: number
          tier?: string | null
          website?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          kind?: string
          logo_url?: string | null
          name?: string
          sort_order?: number
          tier?: string | null
          website?: string | null
        }
        Relationships: []
      }
      event_vip_options: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          event_id: string
          id: string
          name: string
          perks: string[]
          price: number
          sort_order: number
        }
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          event_id: string
          id?: string
          name: string
          perks?: string[]
          price?: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          event_id?: string
          id?: string
          name?: string
          perks?: string[]
          price?: number
          sort_order?: number
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          target_id: string
          target_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string | null
          metadata: Json
          read: boolean
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          metadata?: Json
          read?: boolean
          title: string
          type?: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          metadata?: Json
          read?: boolean
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      party_events: {
        Row: {
          access_conditions: string | null
          address: string | null
          age_min: number | null
          capacity: number | null
          category: string
          city: string
          created_at: string
          description: string | null
          dress_code: string | null
          ends_at: string | null
          gallery_urls: string[]
          hidden: boolean
          id: string
          image_url: string | null
          is_draft: boolean
          latitude: number
          longitude: number
          name: string
          owner_id: string | null
          price_from: number
          rules: string | null
          starts_at: string
          status: Database["public"]["Enums"]["moderation_status"]
          tags: string[]
          ticket_url: string | null
          timezone: string
          trailer_url: string | null
          updated_at: string
          venue: string
          video_urls: string[]
        }
        Insert: {
          access_conditions?: string | null
          address?: string | null
          age_min?: number | null
          capacity?: number | null
          category?: string
          city: string
          created_at?: string
          description?: string | null
          dress_code?: string | null
          ends_at?: string | null
          gallery_urls?: string[]
          hidden?: boolean
          id?: string
          image_url?: string | null
          is_draft?: boolean
          latitude: number
          longitude: number
          name: string
          owner_id?: string | null
          price_from?: number
          rules?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["moderation_status"]
          tags?: string[]
          ticket_url?: string | null
          timezone?: string
          trailer_url?: string | null
          updated_at?: string
          venue: string
          video_urls?: string[]
        }
        Update: {
          access_conditions?: string | null
          address?: string | null
          age_min?: number | null
          capacity?: number | null
          category?: string
          city?: string
          created_at?: string
          description?: string | null
          dress_code?: string | null
          ends_at?: string | null
          gallery_urls?: string[]
          hidden?: boolean
          id?: string
          image_url?: string | null
          is_draft?: boolean
          latitude?: number
          longitude?: number
          name?: string
          owner_id?: string | null
          price_from?: number
          rules?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["moderation_status"]
          tags?: string[]
          ticket_url?: string | null
          timezone?: string
          trailer_url?: string | null
          updated_at?: string
          venue?: string
          video_urls?: string[]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          city: string | null
          country: string | null
          created_at: string
          display_name: string | null
          id: string
          phone: string | null
          role_selected: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          role_selected?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          role_selected?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      provider_active_modules: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          module_slug: string
          provider_id: string
          settings: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          module_slug: string
          provider_id: string
          settings?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          module_slug?: string
          provider_id?: string
          settings?: Json
          updated_at?: string
        }
        Relationships: []
      }
      provider_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          name: string
          parent_slug: string | null
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          parent_slug?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          parent_slug?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      provider_galleries: {
        Row: {
          cover_url: string | null
          created_at: string
          description: string | null
          event_date: string | null
          event_type: string | null
          id: string
          is_published: boolean
          location: string | null
          photo_urls: string[]
          provider_id: string
          sort_order: number
          tags: string[]
          title: string
          updated_at: string
          video_urls: string[]
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          event_date?: string | null
          event_type?: string | null
          id?: string
          is_published?: boolean
          location?: string | null
          photo_urls?: string[]
          provider_id: string
          sort_order?: number
          tags?: string[]
          title: string
          updated_at?: string
          video_urls?: string[]
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          event_date?: string | null
          event_type?: string | null
          id?: string
          is_published?: boolean
          location?: string | null
          photo_urls?: string[]
          provider_id?: string
          sort_order?: number
          tags?: string[]
          title?: string
          updated_at?: string
          video_urls?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "provider_galleries_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_modules: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          name: string
          schema: Json
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          schema?: Json
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          schema?: Json
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      provider_unavailabilities: {
        Row: {
          created_at: string
          date: string
          id: string
          provider_id: string
          reason: string | null
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          provider_id: string
          reason?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          provider_id?: string
          reason?: string | null
        }
        Relationships: []
      }
      providers: {
        Row: {
          address: string | null
          available_days: number[]
          banner_url: string | null
          category: string
          city: string
          contact: Json
          created_at: string
          currency: string
          custom_fields: Json
          description: string | null
          gallery_urls: string[]
          hidden: boolean
          id: string
          image_url: string | null
          included: string[]
          languages: string[]
          latitude: number | null
          longitude: number | null
          name: string
          owner_id: string | null
          price_from: number
          price_to: number | null
          rating: number
          reviews_count: number
          services: Json
          social_links: Json
          status: Database["public"]["Enums"]["moderation_status"]
          subcategory: string | null
          tags: string[] | null
          team_size: number | null
          updated_at: string
          video_urls: string[]
          years_experience: number | null
        }
        Insert: {
          address?: string | null
          available_days?: number[]
          banner_url?: string | null
          category: string
          city: string
          contact?: Json
          created_at?: string
          currency?: string
          custom_fields?: Json
          description?: string | null
          gallery_urls?: string[]
          hidden?: boolean
          id?: string
          image_url?: string | null
          included?: string[]
          languages?: string[]
          latitude?: number | null
          longitude?: number | null
          name: string
          owner_id?: string | null
          price_from?: number
          price_to?: number | null
          rating?: number
          reviews_count?: number
          services?: Json
          social_links?: Json
          status?: Database["public"]["Enums"]["moderation_status"]
          subcategory?: string | null
          tags?: string[] | null
          team_size?: number | null
          updated_at?: string
          video_urls?: string[]
          years_experience?: number | null
        }
        Update: {
          address?: string | null
          available_days?: number[]
          banner_url?: string | null
          category?: string
          city?: string
          contact?: Json
          created_at?: string
          currency?: string
          custom_fields?: Json
          description?: string | null
          gallery_urls?: string[]
          hidden?: boolean
          id?: string
          image_url?: string | null
          included?: string[]
          languages?: string[]
          latitude?: number | null
          longitude?: number | null
          name?: string
          owner_id?: string | null
          price_from?: number
          price_to?: number | null
          rating?: number
          reviews_count?: number
          services?: Json
          social_links?: Json
          status?: Database["public"]["Enums"]["moderation_status"]
          subcategory?: string | null
          tags?: string[] | null
          team_size?: number | null
          updated_at?: string
          video_urls?: string[]
          years_experience?: number | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          provider_id: string
          rating: number
          updated_at: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          provider_id: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          provider_id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          buyer_email: string | null
          buyer_name: string | null
          created_at: string
          currency: string
          event_id: string
          id: string
          payment_ref: string | null
          quantity: number
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_code: string
          ticket_type: string
          total_price: number
          unit_price: number
          updated_at: string
          user_id: string
        }
        Insert: {
          buyer_email?: string | null
          buyer_name?: string | null
          created_at?: string
          currency?: string
          event_id: string
          id?: string
          payment_ref?: string | null
          quantity?: number
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_code?: string
          ticket_type?: string
          total_price?: number
          unit_price?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          buyer_email?: string | null
          buyer_name?: string | null
          created_at?: string
          currency?: string
          event_id?: string
          id?: string
          payment_ref?: string | null
          quantity?: number
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_code?: string
          ticket_type?: string
          total_price?: number
          unit_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "party_events"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      provider_unavailabilities_public: {
        Row: {
          created_at: string | null
          date: string | null
          id: string | null
          provider_id: string | null
        }
        Insert: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          provider_id?: string | null
        }
        Update: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          provider_id?: string | null
        }
        Relationships: []
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          display_name: string | null
          id: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      event_owner: { Args: { _event_id: string }; Returns: string }
      get_or_create_direct_conversation: {
        Args: { _other: string }
        Returns: string
      }
      get_public_profiles: {
        Args: { _user_ids: string[] }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
        }[]
      }
      has_accepted_booking: {
        Args: { _client: string; _provider: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_conversation_member: {
        Args: { _conv_id: string; _user: string }
        Returns: boolean
      }
      is_event_owner: {
        Args: { _event_id: string; _user: string }
        Returns: boolean
      }
      is_event_visible: { Args: { _event_id: string }; Returns: boolean }
      is_provider_visible: { Args: { _provider_id: string }; Returns: boolean }
      provider_owner: { Args: { _provider_id: string }; Returns: string }
      refresh_provider_rating: {
        Args: { _provider_id: string }
        Returns: undefined
      }
      search_providers: {
        Args: {
          _category?: string
          _city?: string
          _modules?: string[]
          _price_max?: number
          _price_min?: number
          _q?: string
          _subcategory?: string
        }
        Returns: {
          address: string | null
          available_days: number[]
          banner_url: string | null
          category: string
          city: string
          contact: Json
          created_at: string
          currency: string
          custom_fields: Json
          description: string | null
          gallery_urls: string[]
          hidden: boolean
          id: string
          image_url: string | null
          included: string[]
          languages: string[]
          latitude: number | null
          longitude: number | null
          name: string
          owner_id: string | null
          price_from: number
          price_to: number | null
          rating: number
          reviews_count: number
          services: Json
          social_links: Json
          status: Database["public"]["Enums"]["moderation_status"]
          subcategory: string | null
          tags: string[] | null
          team_size: number | null
          updated_at: string
          video_urls: string[]
          years_experience: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "providers"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_users: {
        Args: { _q: string }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
        }[]
      }
      user_provider_id: { Args: { _user: string }; Returns: string }
    }
    Enums: {
      app_role: "organisateur" | "prestataire" | "client" | "admin"
      booking_status:
        | "pending"
        | "accepted"
        | "declined"
        | "cancelled"
        | "completed"
      moderation_status: "pending" | "approved" | "rejected"
      notification_type: "booking" | "message" | "kyc" | "payment" | "system"
      ticket_status: "pending" | "paid" | "cancelled" | "used"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["organisateur", "prestataire", "client", "admin"],
      booking_status: [
        "pending",
        "accepted",
        "declined",
        "cancelled",
        "completed",
      ],
      moderation_status: ["pending", "approved", "rejected"],
      notification_type: ["booking", "message", "kyc", "payment", "system"],
      ticket_status: ["pending", "paid", "cancelled", "used"],
    },
  },
} as const
